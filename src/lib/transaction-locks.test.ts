import assert from "node:assert/strict";
import test from "node:test";
import { compareAndSetOrderState, lockUserForOrderCreation } from "./transaction-locks";

function createSerializedUserLock() {
  let tail = Promise.resolve();
  return () => {
    let releaseForTransaction: (() => void) | undefined;
    const client = {
      $queryRaw: async (query: { sql: string; values: unknown[] }) => {
        assert.match(query.sql, /FOR UPDATE/i);
        assert.deepEqual(query.values, ["user-1"]);
        const previous = tail;
        let release!: () => void;
        const next = new Promise<void>((resolve) => { release = resolve; });
        tail = previous.then(() => next);
        await previous;
        releaseForTransaction = release;
        return [{ id: "user-1" }];
      },
    };
    return {
      client,
      release: () => releaseForTransaction?.(),
    };
  };
}

test("FOR UPDATE serializa pedidos simultâneos do mesmo utilizador", async () => {
  const createLock = createSerializedUserLock();
  const pendingOrders: string[][] = [];
  let created = 0;

  const createOrder = async () => {
    const lock = createLock();
    await lockUserForOrderCreation(lock.client as never, "user-1");
    try {
      const wanted = ["book-1", "book-2"];
      const existing = pendingOrders.find((ids) => ids.join(",") === wanted.join(","));
      if (existing) return "existing";
      await new Promise((resolve) => setTimeout(resolve, 5));
      pendingOrders.push(wanted);
      created += 1;
      return "created";
    } finally {
      lock.release();
    }
  };

  const results = await Promise.all([createOrder(), createOrder()]);
  assert.deepEqual(results.sort(), ["created", "existing"]);
  assert.equal(created, 1);
  assert.equal(pendingOrders.length, 1);
});

test("compare-and-set permite uma única transição simultânea do pedido", async () => {
  const order = { status: "PENDING", paymentStatus: "PENDING" };
  const tx = {
    order: {
      updateMany: async ({ where, data }: { where: { status: string; paymentStatus: string }; data: { status?: string; paymentStatus?: string } }) => {
        if (order.status !== where.status || order.paymentStatus !== where.paymentStatus) return { count: 0 };
        if (data.status) order.status = data.status;
        if (data.paymentStatus) order.paymentStatus = data.paymentStatus;
        return { count: 1 };
      },
    },
  };
  const transition = () => compareAndSetOrderState(tx as never, {
    id: "order-1",
    expectedStatus: "PENDING",
    expectedPaymentStatus: "PENDING",
    data: { status: "COMPLETED", paymentStatus: "PAID" },
  });

  const results = await Promise.all([transition(), transition()]);
  assert.deepEqual(results.sort(), [false, true]);
  assert.deepEqual(order, { status: "COMPLETED", paymentStatus: "PAID" });
});

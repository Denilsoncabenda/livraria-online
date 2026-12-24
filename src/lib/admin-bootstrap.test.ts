import assert from "node:assert/strict";
import test from "node:test";
import {
  canCreateFirstAdmin,
  FIRST_ADMIN_APPLICATION_TABLE_COUNT,
  FIRST_ADMIN_BOOTSTRAP_CONFIRMATION,
  FirstAdminAlreadyClaimedError,
  isFirstAdminBootstrapConfirmed,
  isPublicAdminRegistrationEnabled,
  provisionFirstAdmin,
  type FirstAdminData,
  type FirstAdminDatabase,
  type FirstAdminTransaction,
  type FirstAdminUser,
} from "./admin-bootstrap";

const adminData: FirstAdminData = {
  name: "New Administrator",
  email: "admin@example.test",
  password: "already-hashed-password",
};

class FakeFirstAdminDatabase implements FirstAdminDatabase {
  markerCommitted = false;
  users: FirstAdminUser[] = [];
  failNextCreate = false;
  otherTableCounts = Array(FIRST_ADMIN_APPLICATION_TABLE_COUNT - 1).fill(0);
  countBarrierParticipants = 0;
  countBarrierTarget = 0;
  private countBarrier: Promise<void> | null = null;
  private releaseCountBarrier: (() => void) | null = null;
  private claimTail: Promise<void> = Promise.resolve();

  synchronizeCounts(participants: number): void {
    this.countBarrierTarget = participants;
    this.countBarrier = new Promise<void>((resolve) => {
      this.releaseCountBarrier = resolve;
    });
  }

  async transaction<T>(work: (tx: FirstAdminTransaction) => Promise<T>): Promise<T> {
    let markerStaged = false;
    let claimRelease: () => void = () => {};
    let claimHeld = false;

    const tx: FirstAdminTransaction = {
      hasBootstrapMarker: async () => this.markerCommitted,
      countApplicationTables: async () => {
        this.countBarrierParticipants += 1;
        if (
          this.countBarrier &&
          this.countBarrierParticipants >= this.countBarrierTarget
        ) {
          this.releaseCountBarrier?.();
        }
        await this.countBarrier;
        return [this.users.length, ...this.otherTableCounts];
      },
      claimBootstrap: async () => {
        const predecessor = this.claimTail;
        this.claimTail = new Promise<void>((resolve) => {
          claimRelease = resolve;
        });
        await predecessor;
        claimHeld = true;

        if (this.markerCommitted) {
          claimHeld = false;
          claimRelease();
          throw new FirstAdminAlreadyClaimedError();
        }
        markerStaged = true;
      },
      createAdmin: async (data) => {
        if (this.failNextCreate) {
          this.failNextCreate = false;
          throw new Error("simulated admin creation failure");
        }
        return {
          id: "first-admin-id",
          name: data.name,
          email: data.email,
          role: "ADMIN",
          createdAt: new Date("2026-12-24T00:00:00.000Z"),
        };
      },
    };

    try {
      const result = await work(tx);
      if (markerStaged) this.markerCommitted = true;
      if (markerStaged) {
        this.users.push({
          id: "first-admin-id",
          name: adminData.name,
          email: adminData.email,
          role: "ADMIN",
          createdAt: new Date("2026-12-24T00:00:00.000Z"),
        });
      }
      return result;
    } finally {
      if (claimHeld) claimRelease();
    }
  }
}

test("bootstrap requires the exact explicit confirmation", () => {
  assert.equal(isFirstAdminBootstrapConfirmed(FIRST_ADMIN_BOOTSTRAP_CONFIRMATION), true);
  assert.equal(isFirstAdminBootstrapConfirmed(undefined), false);
  assert.equal(isFirstAdminBootstrapConfirmed("true"), false);
});

test("public administrator registration is opt-in and first-user only", () => {
  assert.equal(isPublicAdminRegistrationEnabled(undefined), false);
  assert.equal(isPublicAdminRegistrationEnabled("false"), false);
  assert.equal(isPublicAdminRegistrationEnabled("true"), true);
  assert.equal(canCreateFirstAdmin(0), true);
  assert.equal(canCreateFirstAdmin(1), false);
  assert.equal(canCreateFirstAdmin(-1), false);
});

test("two simultaneous bootstrap attempts create exactly one administrator", async () => {
  const database = new FakeFirstAdminDatabase();
  database.synchronizeCounts(2);

  const results = await Promise.all([
    provisionFirstAdmin(database, adminData),
    provisionFirstAdmin(database, { ...adminData, email: "other@example.test" }),
  ]);

  assert.deepEqual(results.map((result) => result.status).sort(), [
    "already-initialized",
    "created",
  ]);
  assert.equal(database.markerCommitted, true);
  assert.equal(database.users.length, 1);
});

test("two sequential bootstrap attempts refuse the second attempt", async () => {
  const database = new FakeFirstAdminDatabase();

  assert.equal((await provisionFirstAdmin(database, adminData)).status, "created");
  assert.equal((await provisionFirstAdmin(database, adminData)).status, "already-initialized");
  assert.equal(database.users.length, 1);
});

test("data in any other application table prevents bootstrap", async () => {
  const database = new FakeFirstAdminDatabase();
  database.otherTableCounts[8] = 1;

  assert.equal((await provisionFirstAdmin(database, adminData)).status, "database-not-empty");
  assert.equal(database.markerCommitted, false);
  assert.equal(database.users.length, 0);
});

test("admin creation failure rolls back the marker and user together", async () => {
  const database = new FakeFirstAdminDatabase();
  database.failNextCreate = true;

  await assert.rejects(
    provisionFirstAdmin(database, adminData),
    /simulated admin creation failure/,
  );
  assert.equal(database.markerCommitted, false);
  assert.equal(database.users.length, 0);
});

test("bootstrap can be retried after a failed transaction rollback", async () => {
  const database = new FakeFirstAdminDatabase();
  database.failNextCreate = true;
  await assert.rejects(provisionFirstAdmin(database, adminData));

  assert.equal((await provisionFirstAdmin(database, adminData)).status, "created");
  assert.equal(database.markerCommitted, true);
  assert.equal(database.users.length, 1);
});

test("a completed bootstrap cannot be repeated", async () => {
  const database = new FakeFirstAdminDatabase();
  assert.equal((await provisionFirstAdmin(database, adminData)).status, "created");

  const repeated = await provisionFirstAdmin(database, {
    ...adminData,
    email: "second-admin@example.test",
  });
  assert.equal(repeated.status, "already-initialized");
  assert.equal(database.users.length, 1);
});

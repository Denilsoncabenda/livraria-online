import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number | string | any, symbol: string = "Kz"): string {
  const num = typeof value === "number" ? value : Number(value);
  if (isNaN(num) || num === 0) {
    return "Grátis";
  }

  const formattedNum = new Intl.NumberFormat("pt-PT", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);

  if (symbol === "€") {
    return `${formattedNum} €`;
  }
  if (symbol === "$" || symbol === "R$") {
    return `${symbol} ${formattedNum}`;
  }
  return `${formattedNum} ${symbol}`;
}

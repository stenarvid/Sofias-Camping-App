// Both inventory writes and backup imports use the same limits. Null means
// that an item has no fill target; zero means deliberately empty.
export function validatePackingDetails(
  quantity: number,
  fillPercent: number | null,
) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 9999) {
    throw new Error("Quantity must be a whole number from 1 to 9999.");
  }
  if (
    fillPercent !== null &&
    (!Number.isInteger(fillPercent) || fillPercent < 0 || fillPercent > 100)
  ) {
    throw new Error(
      "Fill level must be a whole percentage from 0 to 100, or left blank.",
    );
  }
}

export function packingDescription(
  quantity: number,
  fillPercent: number | null,
) {
  return `Quantity: ${quantity}${fillPercent === null ? "" : ` · Fill to ${fillPercent}%${quantity > 1 ? " each" : ""}`}`;
}

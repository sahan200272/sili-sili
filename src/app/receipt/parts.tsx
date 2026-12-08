// Shared pieces of the 58 mm receipts (bills and day summary). Pure black for thermal paper.

export function Rule() {
  return <div className="my-1 border-t border-dashed border-black" />;
}

export function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between gap-2 ${bold ? "font-bold" : ""}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

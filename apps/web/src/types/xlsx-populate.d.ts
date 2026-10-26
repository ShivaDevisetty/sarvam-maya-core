// Minimal types for the parts of xlsx-populate the Vault export uses (the package ships none).
declare module "xlsx-populate" {
  type Value = string | number | boolean | Date | null | undefined;
  interface Range { value(rows: Value[][]): Range; style(name: string, value: unknown): Range }
  interface Cell { value(v: Value | Value[][]): Cell; style(name: string, value: unknown): Cell }
  interface Column { width(w: number): Column }
  interface Sheet {
    name(n: string): Sheet;
    cell(ref: string): Cell;
    range(ref: string): Range;
    column(c: string): Column;
    freezePanes(ref: string): Sheet;
  }
  interface Workbook { sheet(i: number | string): Sheet; addSheet(name: string): Sheet; outputAsync(opts?: { password?: string }): Promise<Buffer> }
  const XlsxPopulate: { fromBlankAsync(): Promise<Workbook> };
  export default XlsxPopulate;
}

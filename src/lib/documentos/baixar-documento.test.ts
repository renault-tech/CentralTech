import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const baixar = vi.fn();
vi.mock("@/lib/documentos/config", () => ({ tokenDeAcesso: async () => ({ token: "tok" }) }));
vi.mock("@/lib/documentos/google", () => ({ baixar: (...a: unknown[]) => baixar(...a) }));

import { baixarPdfDoDrive } from "./baixar-documento";

const pdf = () => new Response(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]));
const html = () => new Response("<html>login</html>", { status: 200, headers: { "content-type": "text/html" } });

afterEach(() => {
  vi.unstubAllGlobals();
  baixar.mockReset();
});

describe("baixarPdfDoDrive", () => {
  it("documento da plataforma sem link público: o link devolve HTML e cai para o token", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => html()));
    baixar.mockResolvedValue(pdf());
    const r = await baixarPdfDoDrive({ drive_file_id: "abc", no_app: false });
    expect("bytes" in r).toBe(true);
    expect(baixar).toHaveBeenCalledWith("tok", "abc");
  });
  it("documento antigo por link público: não precisa do token", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => pdf()));
    const r = await baixarPdfDoDrive({ drive_file_id: "abc", no_app: false });
    expect("bytes" in r).toBe(true);
    expect(baixar).not.toHaveBeenCalled();
  });
  it("cópia publicada (no_app) usa só o token", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    baixar.mockResolvedValue(pdf());
    const r = await baixarPdfDoDrive({ drive_file_id: "abc", no_app: true });
    expect("bytes" in r).toBe(true);
    expect(f).not.toHaveBeenCalled();
  });
  it("nada entrega PDF: devolve erro, sem lançar", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => html()));
    baixar.mockRejectedValue(new Error("404"));
    const r = await baixarPdfDoDrive({ drive_file_id: "abc", no_app: false });
    expect("erro" in r).toBe(true);
  });
  it("respeita o limite de tamanho", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => pdf()));
    const r = await baixarPdfDoDrive({ drive_file_id: "abc", no_app: false }, undefined, 4);
    expect("erro" in r).toBe(true);
  });
});

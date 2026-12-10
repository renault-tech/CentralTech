import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchTolerante } from "./fetch-tolerante";

const futuro = () => new Response('{"code":"PGRST303","message":"JWT issued at future"}', { status: 401 });
const ok = () => new Response("[]", { status: 200 });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("fetchTolerante", () => {
  it("tenta de novo quando o token vem 'emitido no futuro'", async () => {
    vi.useFakeTimers();
    const f = vi.fn().mockResolvedValueOnce(futuro()).mockResolvedValueOnce(ok());
    vi.stubGlobal("fetch", f);
    const p = fetchTolerante("https://x/rest");
    await vi.runAllTimersAsync();
    expect((await p).status).toBe(200);
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("não repete outros erros", async () => {
    const f = vi.fn().mockResolvedValue(new Response('{"message":"JWT expired"}', { status: 401 }));
    vi.stubGlobal("fetch", f);
    expect((await fetchTolerante("https://x/rest")).status).toBe(401);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("desiste depois de 3 novas tentativas", async () => {
    vi.useFakeTimers();
    const f = vi.fn().mockImplementation(async () => futuro());
    vi.stubGlobal("fetch", f);
    const p = fetchTolerante("https://x/rest");
    await vi.runAllTimersAsync();
    expect((await p).status).toBe(401);
    expect(f).toHaveBeenCalledTimes(4);
  });
});

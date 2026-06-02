import { describe, expect, it } from "vitest";
import {
  buildIpfsGatewayUrl,
  createIpfsGatewayAdapter,
  formatIpfsUri,
  isValidIpfsCid,
  parseIpfsLocator
} from "./index";

const cidV0 = "QmYwAPJzv5CZsnAzt8auVZRnT3n6uYQW2LB9WnYvXQyG7v";
const cidV1 = "bafybeigdyrzt5a3q4um7m7q5k4ks4hpae3k53q6xqlq7v7kqg5qj4qkqju";

describe("@selffill/ipfs", () => {
  it("validates supported CID shapes", () => {
    expect(isValidIpfsCid(cidV0)).toBe(true);
    expect(isValidIpfsCid(cidV1)).toBe(true);
    expect(isValidIpfsCid("not-a-cid")).toBe(false);
  });

  it("parses and formats IPFS locators", () => {
    const locator = parseIpfsLocator(`ipfs://${cidV1}/docs/spec.json`);

    expect(locator).toEqual({
      cid: cidV1,
      path: ["docs", "spec.json"]
    });
    expect(formatIpfsUri(locator)).toBe(`ipfs://${cidV1}/docs/spec.json`);
    expect(formatIpfsUri({ cid: cidV1, path: ["schema files", "person.json"] })).toBe(
      `ipfs://${cidV1}/schema%20files/person.json`
    );
  });

  it("rejects unsafe locators and paths", () => {
    expect(() => parseIpfsLocator(`https://example.test/ipfs/${cidV1}`)).toThrow("ipfs://");
    expect(() => parseIpfsLocator(`ipfs://${cidV1}?download=true`)).toThrow("query");
    expect(() => parseIpfsLocator(`ipfs://${cidV1}/../secret`)).toThrow("Unsafe");
    expect(() => parseIpfsLocator(`ipfs://${cidV1}/%2Fsecret`)).toThrow("Unsafe");
  });

  it("builds HTTPS gateway URLs and rejects unsafe gateways", () => {
    expect(buildIpfsGatewayUrl("https://gateway.example", `ipfs://${cidV1}/docs/spec.json`)).toBe(
      `https://gateway.example/ipfs/${cidV1}/docs/spec.json`
    );

    expect(() => buildIpfsGatewayUrl("http://gateway.example", `ipfs://${cidV1}`)).toThrow("HTTPS");
    expect(() => buildIpfsGatewayUrl("https://user:pass@gateway.example", `ipfs://${cidV1}`)).toThrow("credentials");
  });

  it("enforces CID allowlists", async () => {
    const adapter = createIpfsGatewayAdapter({
      gateways: ["https://gateway.example"],
      allowedCids: [cidV0],
      fetchImpl: async () => new Response("{}", { headers: { "content-type": "application/json" } })
    });

    await expect(adapter.resolve(`ipfs://${cidV1}`)).rejects.toThrow("allowed");
  });

  it("resolves bounded JSON through configured gateways", async () => {
    let requestInit: RequestInit | undefined;
    const adapter = createIpfsGatewayAdapter({
      gateways: ["https://gateway.example"],
      allowedCids: [cidV1],
      maxBytes: 256,
      fetchImpl: async (url, init) => {
        requestInit = init;
        return new Response(JSON.stringify({ ok: true, url }), {
          headers: {
            "content-type": "application/json"
          }
        });
      }
    });

    const result = await adapter.resolveJson<{ ok: boolean; url: string }>(`ipfs://${cidV1}/manifest.json`);

    expect(result.ok).toBe(true);
    expect(result.url).toBe(`https://gateway.example/ipfs/${cidV1}/manifest.json`);
    expect(requestInit?.credentials).toBe("omit");
    expect(requestInit?.redirect).toBe("error");
    expect(requestInit?.referrerPolicy).toBe("no-referrer");
  });

  it("rejects unexpected content types and oversized responses", async () => {
    const wrongType = createIpfsGatewayAdapter({
      gateways: ["https://gateway.example"],
      fetchImpl: async () => new Response("<html></html>", { headers: { "content-type": "text/html" } })
    });
    await expect(wrongType.resolve(`ipfs://${cidV1}`)).rejects.toThrow("Unable to resolve");

    const oversized = createIpfsGatewayAdapter({
      gateways: ["https://gateway.example"],
      maxBytes: 4,
      fetchImpl: async () => new Response("too-large", { headers: { "content-type": "text/plain" } })
    });
    await expect(oversized.resolve(`ipfs://${cidV1}`)).rejects.toThrow("Unable to resolve");
  });
});

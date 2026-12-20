import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, expect, it, vi } from "vitest";
import { verifyHubToken } from "./hub-token";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("accepts a signed Firebase ID token for the configured Margin project only", async () => {
  const projectId = "margin-test";
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = await exportJWK(publicKey);
  const fetchKey = vi.fn(async () => Response.json({ keys: [{ ...jwk, kid: "test" }] }));
  vi.stubGlobal("fetch", fetchKey);
  vi.stubEnv("FIREBASE_PROJECT_ID", projectId);

  function sign(audience: string, expiration = "1h") {
    return new SignJWT({
      auth_time: Math.floor(Date.now() / 1000),
      email: "player@example.com",
      email_verified: true,
    })
      .setProtectedHeader({ alg: "RS256", kid: "test" })
      .setIssuer(`https://securetoken.google.com/${projectId}`)
      .setAudience(audience)
      .setSubject("player")
      .setIssuedAt()
      .setExpirationTime(expiration)
      .sign(privateKey);
  }

  expect(await verifyHubToken(await sign(projectId))).toMatchObject({
    user: { id: "firebase:player", email: "player@example.com", emailVerified: true },
  });
  expect(fetchKey).toHaveBeenCalledWith(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
    expect.anything(),
  );
  expect(await verifyHubToken(await sign("another-project"))).toBeNull();
  expect(await verifyHubToken(await sign(projectId, "1h ago"))).toBeNull();
  expect(await verifyHubToken("")).toBeNull();
  vi.stubEnv("FIREBASE_PROJECT_ID", "");
  expect(await verifyHubToken(await sign(projectId))).toBeNull();
});

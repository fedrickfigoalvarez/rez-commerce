type MidtransEnvironment = Record<string, string | undefined>;

export type MidtransConfig = {
  serverKey: string;
  signatureSecretKey: string;
};

function requireEnvironmentValue(
  env: MidtransEnvironment,
  name: string,
): string {
  const value = env[name]?.trim();

  if (!value) {
    throw new Error(`${name} is not set.`);
  }

  return value;
}

export function getMidtransConfig(
  env: MidtransEnvironment = process.env,
): MidtransConfig {
  return {
    serverKey: requireEnvironmentValue(env, "MIDTRANS_SERVER_KEY"),
    signatureSecretKey: requireEnvironmentValue(
      env,
      "MIDTRANS_SIGNATURE_SECRET_KEY",
    ),
  };
}

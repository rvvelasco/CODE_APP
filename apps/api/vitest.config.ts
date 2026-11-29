import { defineConfig } from "vitest/config";

// Las pruebas corren contra un Postgres real (base aparte), en serie.
export default defineConfig({
  test: {
    globalSetup: ["./test/preparar-base.ts"],
    fileParallelism: false,
    env: {
      NODE_ENV: "test",
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ?? "postgresql://app:app@localhost:5432/fidelizacion_test",
      ADMIN_EMAILS: "admin@tienda.com",
      MAIL_MODE: "CONSOLE",
      PUSH_MODE: "CONSOLE",
      AUTH_SECRET: "secreto-test",
      CODE_SYSTEM_SECRET: "secreto-code-system-test",
    },
    testTimeout: 20000,
  },
});

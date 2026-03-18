import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: './worker/db/schema.ts',
  out: './worker/db/migrations',
  dialect: 'sqlite',
  dbCredentials: {
    url: 'file:.wrangler\\state\\v3\\d1\\miniflare-D1DatabaseObject\\e987a51ee0324fbd74f030eccca7a3a03f2607b523faa961f631889468c58b76.sqlite',
  },
});

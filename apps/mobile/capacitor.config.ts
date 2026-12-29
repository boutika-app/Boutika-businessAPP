import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "tech.dsquared.boutika",
  appName: "BOUTIKä",
  webDir: "www",
  server: {
    url: process.env.BOUTIKA_SERVER_URL || "https://dtech-boutika.vercel.app",
    cleartext: false,
    androidScheme: "https"
  },
  android: {
    allowMixedContent: false
  }
};

export default config;

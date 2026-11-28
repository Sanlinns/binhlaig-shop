import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { MongoClient } from "mongodb";
import { springSignIn } from "./spring-sign-in";

export function createShopAuth(database: Parameters<typeof mongodbAdapter>[0]) {
  return betterAuth({
    baseURL: process.env.SHOP_APP_ORIGIN,
    secret: process.env.BETTER_AUTH_SECRET,
    database: mongodbAdapter(database),
    session: {
      disableSessionRefresh: true,
    },
    plugins: [springSignIn],
  });
}

let auth: ReturnType<typeof createShopAuth> | undefined;

export function getShopAuth() {
  if (!auth) {
    const uri = process.env.MONGODB_URL;
    const secret = process.env.BETTER_AUTH_SECRET;
    if (!uri || !secret || secret.length < 32 || !process.env.SHOP_APP_ORIGIN) {
      throw new Error("Set MONGODB_URL, SHOP_APP_ORIGIN and a Better Auth secret of at least 32 characters.");
    }
    auth = createShopAuth(new MongoClient(uri).db("binhlaig_shop"));
  }
  return auth;
}
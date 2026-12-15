import { betterAuth } from "better-auth";

import { mongodbAdapter } from "better-auth/adapters/mongodb";

import { MongoClient } from "mongodb";

import { springSignIn } from "./spring-sign-in";

/* =========================================================
   MINI SHOP CONFIGURATION
========================================================= */

const DATABASE_NAME = "binhlaig_shop";

const COOKIE_PREFIX = "binhlaig_mini_shop";

/* =========================================================
   CREATE SHOP AUTH
========================================================= */

export function createShopAuth(
  database: Parameters<typeof mongodbAdapter>[0]
) {
  return betterAuth({
    /* =====================================================
       APPLICATION
    ===================================================== */

    appName: "Binhlaig Mini Shop",

    baseURL: process.env.SHOP_APP_ORIGIN,

    secret: process.env.BETTER_AUTH_SECRET,

    /* =====================================================
       MONGODB DATABASE
    ===================================================== */

    database: mongodbAdapter(database),

    /* =====================================================
       SESSION CONFIGURATION
    ===================================================== */

    session: {
      disableSessionRefresh: true,
    },

    /* =====================================================
       MINI SHOP COOKIE CONFIGURATION
    ===================================================== */

    advanced: {
      cookiePrefix: COOKIE_PREFIX,

      defaultCookieAttributes: {
        httpOnly: true,

        sameSite: "lax",

        secure:
          process.env.SHOP_APP_ORIGIN?.startsWith(
            "https://"
          ) ?? false,

        path: "/",
      },
    },

    /* =====================================================
       SPRING BOOT AUTHENTICATION
    ===================================================== */

    plugins: [springSignIn],
  });
}

/* =========================================================
   AUTH INSTANCE
========================================================= */

let auth:
  | ReturnType<typeof createShopAuth>
  | undefined;

/* =========================================================
   MONGODB CLIENT
========================================================= */

let mongoClient: MongoClient | undefined;

/* =========================================================
   GET MONGODB CLIENT
========================================================= */

function getMongoClient(): MongoClient {
  const uri = process.env.MONGODB_URL;

  if (!uri || !uri.trim()) {
    throw new Error(
      "MONGODB_URL is not configured."
    );
  }

  if (!mongoClient) {
    mongoClient = new MongoClient(uri);
  }

  return mongoClient;
}

/* =========================================================
   GET SHOP AUTH
========================================================= */

export function getShopAuth() {
  if (auth) {
    return auth;
  }

  const secret = process.env.BETTER_AUTH_SECRET;

  const origin = process.env.SHOP_APP_ORIGIN;

  /* =======================================================
     VALIDATE AUTH SECRET
  ======================================================= */

  if (!secret || secret.trim().length < 32) {
    throw new Error(
      "BETTER_AUTH_SECRET must contain at least 32 characters."
    );
  }

  /* =======================================================
     VALIDATE APPLICATION ORIGIN
  ======================================================= */

  if (!origin || !origin.trim()) {
    throw new Error(
      "SHOP_APP_ORIGIN is not configured."
    );
  }

  /* =======================================================
     INITIALIZE DATABASE
  ======================================================= */

  const client = getMongoClient();

  const database = client.db(DATABASE_NAME);

  /* =======================================================
     INITIALIZE AUTH
  ======================================================= */

  auth = createShopAuth(database);

  return auth;
}

/* =========================================================
   AUTH TYPES
========================================================= */

export type ShopAuth = ReturnType<
  typeof createShopAuth
>;

export type ShopSession =
  ShopAuth["$Infer"]["Session"];
import type { CookieOptions, Response } from "express";

const ACCESS_TOKEN_COOKIE = "accessToken";
const REFRESH_TOKEN_COOKIE = "refreshToken";
const ACCESS_TOKEN_MAX_AGE_MS = 15 * 60 * 1000;
const REFRESH_TOKEN_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Whether the refresh cookie must survive cross-site requests, i.e. the web app and the API live on different sites
 * (web on Vercel, API on Render). A `SameSite=Lax` cookie is never sent on such requests, so every refresh failed and
 * users were signed out when their 15-minute access token ran out. `AUTH_COOKIE_CROSS_SITE=true|false` decides;
 * when unset, production assumes cross-site (it also works when the web app proxies /api) and development does not.
 */
export const isCrossSiteCookieMode = (env: NodeJS.ProcessEnv = process.env): boolean => {
    const configured = env.AUTH_COOKIE_CROSS_SITE?.trim().toLowerCase();
    if (configured === "true") return true;
    if (configured === "false") return false;
    return env.NODE_ENV === "production";
};

/**
 * Options for cookies the API must receive cross-site: the refresh token and the scanner's device id. `Partitioned`
 * (CHIPS) keeps them working in browsers that block ordinary third-party cookies; the partition is the web app's site,
 * so another site cannot use them. Neither authorises an action: a forged cross-site refresh only rotates the token
 * (CORS hides the response), and the device id only tells scanners apart.
 */
export const crossSiteCookieOptions = (crossSite: boolean = isCrossSiteCookieMode()): CookieOptions =>
    crossSite
        ? { httpOnly: true, secure: true, sameSite: "none", partitioned: true }
        : { httpOnly: true, secure: true, sameSite: "lax" };

/**
 * The access-token cookie stays `Lax` in every mode: authenticated routes accept it, so letting it travel cross-site
 * would open them to CSRF. The web app sends the access token in the Authorization header anyway.
 */
const ACCESS_COOKIE_OPTIONS: CookieOptions = { httpOnly: true, secure: true, sameSite: "lax" };

export const setAccessTokenCookie = (res: Response, accessToken: string) => {
    res.cookie(ACCESS_TOKEN_COOKIE, accessToken, { ...ACCESS_COOKIE_OPTIONS, maxAge: ACCESS_TOKEN_MAX_AGE_MS });
};

export const setRefreshTokenCookie = (res: Response, refreshToken: string) => {
    res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, { ...crossSiteCookieOptions(), maxAge: REFRESH_TOKEN_MAX_AGE_MS });
};

/** Sets both cookies after sign-up, sign-in or a refresh that rotated the refresh token. */
export const setSessionCookies = (res: Response, tokens: { accessToken: string; refreshToken: string }) => {
    setAccessTokenCookie(res, tokens.accessToken);
    setRefreshTokenCookie(res, tokens.refreshToken);
};

/**
 * Clears the session cookies in both modes: a browser holds a separate cookie per attribute set, and devices signed in
 * before the cross-site change still carry the old `Lax` refresh cookie.
 */
export const clearSessionCookies = (res: Response) => {
    res.clearCookie(ACCESS_TOKEN_COOKIE, ACCESS_COOKIE_OPTIONS);
    res.clearCookie(REFRESH_TOKEN_COOKIE, crossSiteCookieOptions(false));
    res.clearCookie(REFRESH_TOKEN_COOKIE, crossSiteCookieOptions(true));
};

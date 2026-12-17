// Metro needs literal paths; `riv` is an asset extension in metro.config.js
export const OWL_RIV = require("../../../assets/rive/owl.riv");
export const FLAME_RIV = require("../../../assets/rive/flame.riv");
export const CERTIFICATE_RIV = require("../../../assets/rive/certificate.riv");

/** Stills for reduced motion and for the moment before a canvas has drawn. */
export const OWL_STILL = require("../../../assets/images/onboarding/owl-brown.png");
export const CERTIFICATE_DONE = require("../../../assets/rive/certificate-done.png");
export const CERTIFICATE_SEAL = require("../../../assets/rive/certificate-seal.png");

/**
 * The web waits this long where a free-plan Rive splash plays. The native runtime may not draw it: raise it to 2300
 * if the splash shows on a device.
 */
export const RIVE_SPLASH_MS = 0;

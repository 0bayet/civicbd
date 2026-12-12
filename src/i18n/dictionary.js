import { BN_CORE } from "./bnCore.js";
import { BN_ACCOUNT } from "./bnAccount.js";
import { BN_COMMUNITY, BN_ADMIN } from "./bnAdmin.js";
import { BN_MORE } from "./bnMore.js";
import { makePatterns } from "./patterns.js";
import { createTranslator } from "./engine.js";

export const BN_DICTIONARY = { ...BN_CORE, ...BN_ACCOUNT, ...BN_COMMUNITY, ...BN_ADMIN, ...BN_MORE };
const lookup = createTranslator(BN_DICTIONARY, []);
const inner = (text) => (lookup(text) ?? text).trim();
export const translateToBengali = createTranslator(BN_DICTIONARY, makePatterns(inner));

// Written for React Native (not copied). vi/ and en/ come from cinx-web by `pnpm sync:shared`;
// mobile/ holds the app-only namespaces (m*), one per feature group.
import "intl-pluralrules";
import * as SecureStore from "expo-secure-store";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import viAuth from "./vi/auth.json";
import viCommon from "./vi/common.json";
import viHome from "./vi/home.json";
import viCatalog from "./vi/catalog.json";
import viPath from "./vi/path.json";
import viWeek from "./vi/week.json";
import viCourse from "./vi/course.json";
import viPlayer from "./vi/player.json";
import viMyLearning from "./vi/myLearning.json";
import viLearnerHome from "./vi/learnerHome.json";
import viCart from "./vi/cart.json";
import viProfile from "./vi/profile.json";
import viPaths from "./vi/paths.json";
import viPolicies from "./vi/policies.json";
import viOnboarding from "./vi/onboarding.json";
import viPlans from "./vi/plans.json";
import viAssistant from "./vi/assistant.json";
import viReview from "./vi/review.json";
import viCampus from "./vi/campus.json";
import viCampusClub from "./vi/campusClub.json";
import viFriends from "./vi/friends.json";
import enAuth from "./en/auth.json";
import enCommon from "./en/common.json";
import enHome from "./en/home.json";
import enCatalog from "./en/catalog.json";
import enPath from "./en/path.json";
import enWeek from "./en/week.json";
import enCourse from "./en/course.json";
import enPlayer from "./en/player.json";
import enMyLearning from "./en/myLearning.json";
import enLearnerHome from "./en/learnerHome.json";
import enCart from "./en/cart.json";
import enProfile from "./en/profile.json";
import enPaths from "./en/paths.json";
import enPolicies from "./en/policies.json";
import enOnboarding from "./en/onboarding.json";
import enPlans from "./en/plans.json";
import enAssistant from "./en/assistant.json";
import enReview from "./en/review.json";
import enCampus from "./en/campus.json";
import enCampusClub from "./en/campusClub.json";
import enFriends from "./en/friends.json";
import vi_auth from "./mobile/vi/auth.json";
import en_auth from "./mobile/en/auth.json";
import vi_app from "./mobile/vi/app.json";
import en_app from "./mobile/en/app.json";
import vi_learn from "./mobile/vi/learn.json";
import en_learn from "./mobile/en/learn.json";
import vi_engage from "./mobile/vi/engage.json";
import en_engage from "./mobile/en/engage.json";
import vi_shop from "./mobile/vi/shop.json";
import en_shop from "./mobile/en/shop.json";
import vi_assistant from "./mobile/vi/assistant.json";
import en_assistant from "./mobile/en/assistant.json";
import vi_campus from "./mobile/vi/campus.json";
import en_campus from "./mobile/en/campus.json";

export type Language = "vi" | "en";

const STORAGE_KEY = "cinx.lang";

function deviceLanguage(): Language {
  const stored = SecureStore.getItem(STORAGE_KEY);
  if (stored === "vi" || stored === "en") return stored;
  // Vietnamese first, as cinx-web: English only when the user picks it in Profile
  return "vi";
}

void i18n.use(initReactI18next).init({
  lng: deviceLanguage(),
  fallbackLng: "vi",
  defaultNS: "common",
  interpolation: { escapeValue: false },
  resources: {
    vi: {
      auth: viAuth, common: viCommon, home: viHome, catalog: viCatalog, path: viPath, week: viWeek, course: viCourse,
      player: viPlayer, myLearning: viMyLearning, learnerHome: viLearnerHome, cart: viCart, profile: viProfile,
      paths: viPaths, policies: viPolicies, onboarding: viOnboarding, plans: viPlans, assistant: viAssistant,
      review: viReview, campus: viCampus, campusClub: viCampusClub, friends: viFriends,
      mApp: vi_app, mAuth: vi_auth, mLearn: vi_learn, mEngage: vi_engage, mShop: vi_shop, mAssistant: vi_assistant, mCampus: vi_campus,
    },
    en: {
      auth: enAuth, common: enCommon, home: enHome, catalog: enCatalog, path: enPath, week: enWeek, course: enCourse,
      player: enPlayer, myLearning: enMyLearning, learnerHome: enLearnerHome, cart: enCart, profile: enProfile,
      paths: enPaths, policies: enPolicies, onboarding: enOnboarding, plans: enPlans, assistant: enAssistant,
      review: enReview, campus: enCampus, campusClub: enCampusClub, friends: enFriends,
      mApp: en_app, mAuth: en_auth, mLearn: en_learn, mEngage: en_engage, mShop: en_shop, mAssistant: en_assistant, mCampus: en_campus,
    },
  },
});

export function setLanguage(language: Language) {
  SecureStore.setItem(STORAGE_KEY, language);
  return i18n.changeLanguage(language);
}

export default i18n;

/** The locale dates are formatted in: en-US for English, vi-VN otherwise. The one place that decides it, as on cinx-web. */
export function localeOf(language: string = i18n.language): "en-US" | "vi-VN" {
  return language.startsWith("en") ? "en-US" : "vi-VN";
}

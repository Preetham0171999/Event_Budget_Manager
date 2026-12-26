import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { profileStorageConfigured, supabase } from "./lib/supabase";

type CurrencyCode = "INR" | "USD" | "GBP";
export type PlannerScreen = "home" | "event" | "trip" | "monthly" | "profile";
export type ProfileAuthMode = "signIn" | "signUp" | "forgotPassword" | "updatePassword";

type CustomPlannerCategory = {
  id: string;
  name: string;
};

type TripPlan = {
  tripName: string;
  destination: string;
  startDate: string;
  endDate: string;
  travelers: number;
  totalBudget: number;
  currency: CurrencyCode;
  allocations: Record<string, number>;
  customCategories?: CustomPlannerCategory[];
};

type MonthlyPlan = {
  month: string;
  monthlyIncome: number;
  currency: CurrencyCode;
  allocations: Record<string, number>;
  customCategories?: CustomPlannerCategory[];
};

type PlannerPlan = TripPlan | MonthlyPlan;

type SavedPlannerPlan = {
  id: string;
  name: string;
  plan: PlannerPlan;
  createdAt: string;
  updatedAt: string;
};

type SavedPlannerPlanRow = {
  id: string;
  name: string;
  planner_type: string;
  plan: unknown;
  created_at: string;
  updated_at: string;
};

type PlannerPageProps = {
  kind: "trip" | "monthly";
  onHome: () => void;
  profileMenu: ReactNode;
  authReady: boolean;
  userId: string | null;
  onSignIn: () => void;
};

type EventSavedMenuItem = {
  id: string;
  name: string;
  detail: string;
};

type ProfileMenuProps = {
  user: User | null;
  authReady: boolean;
  isAuthBusy: boolean;
  eventSavedPlans: EventSavedMenuItem[];
  onOpenSavedEvent: (id: string) => void;
  onOpenProfile: () => void;
  onChangePassword: () => void;
  onSignOut: () => void;
};

type ProfileSavedItem = {
  id: string;
  name: string;
  kind: "event" | "trip" | "monthly";
  detail: string;
  createdAt: string;
};

type ProfilePageProps = {
  onBack: () => void;
  profileMenu: ReactNode;
  onOpenPlanner: (kind: "event" | "trip" | "monthly") => void;
  authReady: boolean;
  user: User | null;
  authMode: ProfileAuthMode;
  authEmail: string;
  authPassword: string;
  passwordConfirmation: string;
  authMessage: string;
  isAuthBusy: boolean;
  onAuthEmailChange: (value: string) => void;
  onAuthPasswordChange: (value: string) => void;
  onAuthModeChange: (value: ProfileAuthMode) => void;
  onAuthSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onPasswordResetSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onPasswordUpdateSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onPasswordConfirmationChange: (value: string) => void;
  eventSavedPlans: ProfileSavedItem[];
  userId: string | null;
};

const currencies: { code: CurrencyCode; label: string }[] = [
  { code: "INR", label: "INR ₹" },
  { code: "USD", label: "USD $" },
  { code: "GBP", label: "GBP £" },
];

const tripCategories = [
  { id: "transport", name: "Transport", icon: "↗", color: "blue" },
  { id: "stay", name: "Accommodation", icon: "⌂", color: "sage" },
  { id: "food", name: "Food & dining", icon: "◒", color: "peach" },
  { id: "activities", name: "Activities", icon: "✦", color: "gold" },
  { id: "local-travel", name: "Local travel", icon: "↗", color: "mint" },
  { id: "other", name: "Other", icon: "＋", color: "slate" },
];

const monthlyCategories = [
  { id: "housing", name: "Housing", icon: "⌂", color: "sage" },
  { id: "utilities", name: "Utilities", icon: "▦", color: "blue" },
  { id: "groceries", name: "Groceries", icon: "◒", color: "peach" },
  { id: "transport", name: "Transport", icon: "↗", color: "mint" },
  { id: "healthcare", name: "Healthcare", icon: "✚", color: "rose" },
  { id: "personal", name: "Personal", icon: "✧", color: "lavender" },
  { id: "savings", name: "Savings", icon: "◇", color: "gold" },
  { id: "debt", name: "Debt payments", icon: "▤", color: "slate" },
  { id: "other", name: "Other", icon: "＋", color: "slate" },
];

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function createTripPlan(): TripPlan {
  return {
    tripName: "",
    destination: "",
    startDate: "",
    endDate: "",
    travelers: 1,
    totalBudget: 0,
    currency: "INR",
    allocations: {},
  };
}

function createMonthlyPlan(): MonthlyPlan {
  return { month: currentMonth(), monthlyIncome: 0, currency: "INR", allocations: {} };
}

function isAmountMap(value: unknown): value is Record<string, number> {
  return !!value && typeof value === "object" &&
    Object.values(value).every((amount) => typeof amount === "number" && Number.isFinite(amount) && amount >= 0);
}

function isCustomCategory(value: unknown): value is CustomPlannerCategory {
  if (!value || typeof value !== "object") return false;
  const category = value as Partial<CustomPlannerCategory>;
  return typeof category.id === "string" && typeof category.name === "string";
}

function isTripPlan(value: unknown): value is TripPlan {
  if (!value || typeof value !== "object") return false;
  const plan = value as Partial<TripPlan>;
  return (
    typeof plan.tripName === "string" &&
    typeof plan.destination === "string" &&
    typeof plan.startDate === "string" &&
    typeof plan.endDate === "string" &&
    typeof plan.travelers === "number" && Number.isFinite(plan.travelers) && plan.travelers >= 1 &&
    typeof plan.totalBudget === "number" && Number.isFinite(plan.totalBudget) && plan.totalBudget >= 0 &&
    currencies.some(({ code }) => code === plan.currency) &&
    isAmountMap(plan.allocations) &&
    (plan.customCategories === undefined ||
      (Array.isArray(plan.customCategories) && plan.customCategories.every(isCustomCategory)))
  );
}

function isMonthlyPlan(value: unknown): value is MonthlyPlan {
  if (!value || typeof value !== "object") return false;
  const plan = value as Partial<MonthlyPlan>;
  return (
    typeof plan.month === "string" &&
    typeof plan.monthlyIncome === "number" && Number.isFinite(plan.monthlyIncome) && plan.monthlyIncome >= 0 &&
    currencies.some(({ code }) => code === plan.currency) &&
    isAmountMap(plan.allocations) &&
    (plan.customCategories === undefined ||
      (Array.isArray(plan.customCategories) && plan.customCategories.every(isCustomCategory)))
  );
}

function loadPlan<T>(key: string, createPlan: () => T, isValid: (value: unknown) => value is T): { plan: T; error: string } {
  try {
    const saved = window.localStorage.getItem(key);
    if (!saved) return { plan: createPlan(), error: "" };
    const parsed: unknown = JSON.parse(saved);
    if (!isValid(parsed)) throw new Error("The saved plan has an invalid format.");
    return { plan: parsed, error: "" };
  } catch (error) {
    return {
      plan: createPlan(),
      error: `Could not load this plan: ${error instanceof Error ? error.message : "unknown error"}`,
    };
  }
}

function isSavedPlannerPlan(value: unknown, kind: PlannerPageProps["kind"]): value is SavedPlannerPlan {
  if (!value || typeof value !== "object") return false;
  const savedPlan = value as Partial<SavedPlannerPlan>;
  const isValidPlan = kind === "trip" ? isTripPlan(savedPlan.plan) : isMonthlyPlan(savedPlan.plan);
  return (
    typeof savedPlan.id === "string" &&
    typeof savedPlan.name === "string" &&
    isValidPlan &&
    typeof savedPlan.createdAt === "string" &&
    typeof savedPlan.updatedAt === "string"
  );
}

function savedPlannerPlanFromRow(value: unknown, kind: PlannerPageProps["kind"]): SavedPlannerPlan | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<SavedPlannerPlanRow>;
  if (
    typeof row.id !== "string" ||
    typeof row.name !== "string" ||
    row.planner_type !== kind ||
    typeof row.created_at !== "string" ||
    typeof row.updated_at !== "string"
  ) {
    return null;
  }
  const savedPlan = {
    id: row.id,
    name: row.name,
    plan: row.plan,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  return isSavedPlannerPlan(savedPlan, kind) ? savedPlan : null;
}

function savedPlansStorageKeyForUser(storageKey: string, userId?: string): string {
  return `${storageKey}:saved-plans${userId ? `:${userId}` : ""}`;
}

function loadSavedPlannerPlans(key: string, kind: PlannerPageProps["kind"]): { plans: SavedPlannerPlan[]; error: string } {
  try {
    const saved = window.localStorage.getItem(key);
    if (!saved) return { plans: [], error: "" };
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.every((item) => isSavedPlannerPlan(item, kind))) {
      throw new Error("Saved plan history has an invalid format.");
    }
    return { plans: parsed, error: "" };
  } catch (error) {
    return {
      plans: [],
      error: `Could not load saved plans: ${error instanceof Error ? error.message : "unknown error"}`,
    };
  }
}

function savedPlanSummary(savedPlan: SavedPlannerPlan, kind: PlannerPageProps["kind"]): string {
  if (kind === "trip") {
    const trip = savedPlan.plan as TripPlan;
    return `${trip.destination || "Trip"} · ${formatMoney(trip.totalBudget, trip.currency)} budget`;
  }
  const monthly = savedPlan.plan as MonthlyPlan;
  return `${monthly.month} · ${formatMoney(monthly.monthlyIncome, monthly.currency)} income`;
}

function formatAmount(value: number): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 20 }).format(value);
}

function formatMoney(value: number, currency: CurrencyCode): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
}

function restoreCursor(input: HTMLInputElement, formattedValue: string, digitsBeforeCursor: number) {
  requestAnimationFrame(() => {
    let digitsSeen = 0;
    let nextPosition = 0;
    while (nextPosition < formattedValue.length && digitsSeen < digitsBeforeCursor) {
      if (/\d/.test(formattedValue[nextPosition])) digitsSeen += 1;
      nextPosition += 1;
    }
    input.setSelectionRange(nextPosition, nextPosition);
  });
}

function AmountInput({ label, value, onChange, placeholder }: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
}) {
  function handleChange(input: HTMLInputElement) {
    const cursorPosition = input.selectionStart ?? input.value.length;
    const digitsBeforeCursor = input.value.slice(0, cursorPosition).replace(/\D/g, "").length;
    const normalized = input.value.replace(/,/g, "");
    const amount = normalized === "" ? 0 : Math.max(0, Number(normalized) || 0);
    onChange(amount);
    restoreCursor(input, normalized === "" ? "" : formatAmount(amount), digitsBeforeCursor);
  }

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={label}
      placeholder={placeholder ?? "0"}
      value={value ? formatAmount(value) : ""}
      onChange={(event) => handleChange(event.currentTarget)}
    />
  );
}

function ProfileMenu({
  user,
  authReady,
  isAuthBusy,
  eventSavedPlans,
  onOpenSavedEvent,
  onOpenProfile,
  onChangePassword,
  onSignOut,
}: ProfileMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    function closeOnOutsideClick(event: PointerEvent) {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setIsOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  function openAllSavedPlans() {
    setIsOpen(false);
    onOpenProfile();
  }

  function openPasswordChange() {
    setIsOpen(false);
    onChangePassword();
  }

  if (!user) {
    return (
      <button
        className="profile-auth-trigger"
        type="button"
        onClick={onOpenProfile}
        disabled={!authReady || isAuthBusy}
      >
        Create account / Sign in
      </button>
    );
  }

  return (
    <div className="profile-menu" ref={menuRef}>
      <button
        className="profile-menu-trigger"
        type="button"
        aria-haspopup="true"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((current) => !current)}
      >
        <span className="profile-menu-avatar" aria-hidden="true">
          {(user?.email?.[0] ?? "E").toUpperCase()}
        </span>
        <span>Profile</span>
        <span className="profile-menu-chevron" aria-hidden="true">{isOpen ? "⌃" : "⌄"}</span>
      </button>
      {isOpen && (
        <div className="profile-menu-dropdown" aria-label="Profile menu">
          <div className="profile-menu-heading">
            <strong>{user.email ?? "Signed in"}</strong>
            <span>Signed in</span>
          </div>
          <div className="profile-menu-section">
            <h2>Saved events</h2>
            {eventSavedPlans.length ? (
              <div className="profile-menu-plan-list">
                {eventSavedPlans.slice(0, 5).map((savedPlan) => (
                  <button
                    className="profile-menu-plan"
                    type="button"
                    key={savedPlan.id}
                    onClick={() => {
                      setIsOpen(false);
                      onOpenSavedEvent(savedPlan.id);
                    }}
                  >
                    <strong>{savedPlan.name}</strong>
                    <span>{savedPlan.detail}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="profile-menu-empty">No saved event plans yet.</p>
            )}
          </div>
          <button className="profile-menu-all-plans" type="button" onClick={openAllSavedPlans}>
            View all saved plans
          </button>
          <button className="profile-menu-change-password" type="button" onClick={openPasswordChange}>
            Change password
          </button>
          <button className="profile-menu-signout" type="button" onClick={onSignOut} disabled={isAuthBusy}>
            {isAuthBusy ? "Signing out..." : "Sign out"}
          </button>
        </div>
      )}
    </div>
  );
}

function PlannerHome({ onSelect, profileMenu }: {
  onSelect: (screen: PlannerScreen) => void;
  profileMenu: ReactNode;
}) {
  const options = [
    { screen: "event" as const, icon: "✦", title: "Plan an event", detail: "Create a thoughtful budget for a celebration or gathering.", note: "Weddings, birthdays & more", className: "event" },
    { screen: "trip" as const, icon: "↗", title: "Plan a trip", detail: "Estimate travel, stays, meals, and activities in one place.", note: "Plan a trip budget", className: "trip" },
    { screen: "monthly" as const, icon: "◷", title: "Plan a monthly budget", detail: "Set your monthly income and decide where it should go.", note: "Plan income & spending", className: "monthly" },
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Event Budget Planner home" onClick={(event) => event.preventDefault()}>
          <span className="brand-mark">e.</span>
          <span>event budget planner</span>
        </a>
        {profileMenu}
      </header>
      <main className="page-content planner-home">
        <section className="welcome-row">
          <div>
            <p className="eyebrow">A LITTLE CLARITY GOES A LONG WAY</p>
            <h1>What would you like<br />to <em>plan today?</em></h1>
            <p className="subtitle">Choose a planner to get started. Your plans stay saved in this browser.</p>
          </div>
        </section>
        <div className="planner-choice-grid">
          {options.map((option) => (
            <button
              className={`planner-choice-card planner-choice-${option.className}`}
              type="button"
              onClick={() => onSelect(option.screen)}
              key={option.screen}
            >
              <span className="planner-choice-icon" aria-hidden="true">{option.icon}</span>
              <span className="planner-choice-title">{option.title}</span>
              <span className="planner-choice-detail">{option.detail}</span>
              <span className="planner-choice-note">{option.note}<span aria-hidden="true"> →</span></span>
            </button>
          ))}
        </div>
        <p className="planner-local-note">Planning estimates only. No transactions or bank connections.</p>
      </main>
      <footer className="page-footer"><span>Made for moments that matter</span><span>✦</span><span>Event Budget Planner</span></footer>
    </div>
  );
}

function PlannerPage({ kind, onHome, profileMenu, authReady, userId, onSignIn }: PlannerPageProps) {
  const storageKey = kind === "trip" ? "gatherwell.trip-budget-plan" : "gatherwell.monthly-budget-plan";
  const guestSavedPlansKey = savedPlansStorageKeyForUser(storageKey);
  const savedPlansKey = savedPlansStorageKeyForUser(storageKey, userId ?? undefined);
  const [initialState] = useState(() => {
    const currentPlan = kind === "trip"
      ? loadPlan(storageKey, createTripPlan, isTripPlan)
      : loadPlan(storageKey, createMonthlyPlan, isMonthlyPlan);
    const savedPlanHistory = loadSavedPlannerPlans(savedPlansStorageKeyForUser(storageKey, userId ?? undefined), kind);
    return {
      ...currentPlan,
      savedPlans: savedPlanHistory.plans,
      savedPlansError: savedPlanHistory.error,
    };
  });
  const [plan, setPlan] = useState<TripPlan | MonthlyPlan>(initialState.plan);
  const [storageError, setStorageError] = useState(initialState.error);
  const [hasChanges, setHasChanges] = useState(false);
  const [savedPlans, setSavedPlans] = useState<SavedPlannerPlan[]>(initialState.savedPlans);
  const [savedPlansError, setSavedPlansError] = useState(initialState.savedPlansError);
  const [savedPlansMessage, setSavedPlansMessage] = useState("");
  const [savedPlansReady, setSavedPlansReady] = useState(!profileStorageConfigured);
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
  const [newSavedPlanName, setNewSavedPlanName] = useState("");
  const [saveNameError, setSaveNameError] = useState("");
  const [renamingSavedPlanId, setRenamingSavedPlanId] = useState<string | null>(null);
  const [renamingSavedPlanName, setRenamingSavedPlanName] = useState("");
  const [isSavingSavedPlan, setIsSavingSavedPlan] = useState(false);
  const [isUpdatingSavedPlan, setIsUpdatingSavedPlan] = useState(false);

  useEffect(() => {
    if (!hasChanges) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(plan));
      setStorageError("");
    } catch (error) {
      setStorageError(`Could not save this plan in this browser: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }, [hasChanges, plan, storageKey]);

  useEffect(() => {
    if (!authReady) {
      setSavedPlansReady(false);
      return;
    }

    let active = true;
    const cachedResult = loadSavedPlannerPlans(savedPlansKey, kind);
    const client = supabase;
    if (!profileStorageConfigured || userId === null || client === null) {
      setSavedPlans(cachedResult.plans);
      setSavedPlansError(cachedResult.error);
      setSavedPlansReady(true);
      return () => {
        active = false;
      };
    }

    setSavedPlansReady(false);
    setSavedPlansError(cachedResult.error);
    const activeClient = client;

    async function syncSavedPlans() {
      const guestResult = loadSavedPlannerPlans(guestSavedPlansKey, kind);
      const { data, error } = await activeClient
        .from("saved_planner_plans")
        .select("id, name, planner_type, plan, created_at, updated_at")
        .eq("user_id", userId)
        .eq("planner_type", kind)
        .order("created_at", { ascending: false });

      if (!active) return;
      if (error) {
        setSavedPlans([...cachedResult.plans, ...guestResult.plans]);
        setSavedPlansError(`Could not load saved plans from your profile: ${error.message}${cachedResult.error ? ` ${cachedResult.error}` : ""}${guestResult.error ? ` ${guestResult.error}` : ""}`);
        setSavedPlansReady(true);
        return;
      }

      const remotePlans = (data ?? []).map((row) => savedPlannerPlanFromRow(row, kind));
      if (remotePlans.some((savedPlan) => savedPlan === null)) {
        setSavedPlans(cachedResult.plans);
        setSavedPlansError("A saved plan in your profile has an invalid format. It was not overwritten.");
        setSavedPlansReady(true);
        return;
      }
      const validRemotePlans = remotePlans.filter((savedPlan): savedPlan is SavedPlannerPlan => savedPlan !== null);
      const mergedPlans = new Map(validRemotePlans.map((savedPlan) => [savedPlan.id, savedPlan]));
      for (const savedPlan of [...cachedResult.plans, ...guestResult.plans]) {
        if (!mergedPlans.has(savedPlan.id)) mergedPlans.set(savedPlan.id, savedPlan);
      }
      const plansToMigrate = [...mergedPlans.values()].filter(
        (savedPlan) => !validRemotePlans.some((remotePlan) => remotePlan.id === savedPlan.id),
      );

      if (plansToMigrate.length > 0) {
        const { error: saveError } = await activeClient.from("saved_planner_plans").insert(
          plansToMigrate.map((savedPlan) => ({
            id: savedPlan.id,
            user_id: userId,
            planner_type: kind,
            name: savedPlan.name,
            plan: savedPlan.plan,
            created_at: savedPlan.createdAt,
            updated_at: savedPlan.updatedAt,
          })),
        );
        if (!active) return;
        if (saveError) {
          setSavedPlans([...mergedPlans.values()].sort((first, second) => second.createdAt.localeCompare(first.createdAt)));
          setSavedPlansError(`Could not sync saved plans to your profile: ${saveError.message}${guestResult.error ? ` ${guestResult.error}` : ""}`);
          setSavedPlansReady(true);
          return;
        }
      }

      const syncedPlans = [...mergedPlans.values()].sort((first, second) => second.createdAt.localeCompare(first.createdAt));
      setSavedPlans(syncedPlans);
      try {
        window.localStorage.setItem(savedPlansKey, JSON.stringify(syncedPlans));
        if (guestResult.plans.length > 0) window.localStorage.removeItem(guestSavedPlansKey);
        setSavedPlansError("");
      } catch {
        setSavedPlansError("Saved plans are in your profile, but the browser cache could not be updated.");
      }
      if (guestResult.error) setSavedPlansError(guestResult.error);
      setSavedPlansReady(true);
    }

    syncSavedPlans().catch((error: unknown) => {
      if (!active) return;
      setSavedPlans(cachedResult.plans);
      setSavedPlansError(`Could not sync saved plans: ${error instanceof Error ? error.message : "unknown error"}`);
      setSavedPlansReady(true);
    });

    return () => {
      active = false;
    };
  }, [authReady, guestSavedPlansKey, kind, savedPlansKey, userId]);

  function updatePlan(patch: Partial<TripPlan & MonthlyPlan>) {
    setPlan((current) => ({ ...current, ...patch }));
    setHasChanges(true);
  }

  function persistSavedPlans(nextPlans: SavedPlannerPlan[]): boolean {
    try {
      window.localStorage.setItem(savedPlansKey, JSON.stringify(nextPlans));
      setSavedPlans(nextPlans);
      setSavedPlansError("");
      return true;
    } catch (error) {
      setSavedPlansError(`Could not save your saved-plan list: ${error instanceof Error ? error.message : "unknown error"}`);
      return false;
    }
  }

  function cacheProfileSavedPlans(nextPlans: SavedPlannerPlan[]) {
    setSavedPlans(nextPlans);
    try {
      window.localStorage.setItem(savedPlansKey, JSON.stringify(nextPlans));
      setSavedPlansError("");
    } catch {
      setSavedPlansError("Saved plans are in your profile, but the browser cache could not be updated.");
    }
  }

  function openSavePlanDialog() {
    const suggestedName = kind === "trip"
      ? tripPlan.tripName.trim() || tripPlan.destination.trim() || "Trip plan"
      : `${new Date(`${monthlyPlan.month}-01T00:00:00`).toLocaleString(undefined, { month: "long", year: "numeric" })} budget`;
    setNewSavedPlanName(suggestedName);
    setSaveNameError("");
    setSavedPlansError("");
    setSavedPlansMessage("");
    setIsSaveDialogOpen(true);
  }

  async function handleSaveCurrentPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!savedPlansReady || isSavingSavedPlan) return;
    const name = newSavedPlanName.trim();
    if (!name) {
      setSaveNameError("Enter a name for this saved plan.");
      return;
    }
    const timestamp = new Date().toISOString();
    const savedPlan: SavedPlannerPlan = {
      id: crypto.randomUUID(),
      name,
      plan,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const nextPlans = [savedPlan, ...savedPlans];
    setIsSavingSavedPlan(true);
    setSavedPlansError("");
    try {
      if (profileStorageConfigured && userId !== null && supabase !== null) {
        const { error } = await supabase.from("saved_planner_plans").insert({
          id: savedPlan.id,
          user_id: userId,
          planner_type: kind,
          name: savedPlan.name,
          plan: savedPlan.plan,
          created_at: savedPlan.createdAt,
          updated_at: savedPlan.updatedAt,
        });
        if (error) throw new Error(error.message);
        cacheProfileSavedPlans(nextPlans);
        setSavedPlansMessage("Plan saved to your profile.");
      } else {
        if (!persistSavedPlans(nextPlans)) return;
        setSavedPlansMessage("Plan saved on this device.");
      }
      setIsSaveDialogOpen(false);
    } catch (error) {
      setSavedPlansError(`Could not save this plan: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      setIsSavingSavedPlan(false);
    }
  }

  function handleOpenSavedPlan(savedPlan: SavedPlannerPlan) {
    setPlan(savedPlan.plan);
    setHasChanges(true);
    setSavedPlansMessage(`Opened "${savedPlan.name}".`);
    setSavedPlansError("");
  }

  function beginRenameSavedPlan(savedPlan: SavedPlannerPlan) {
    setRenamingSavedPlanId(savedPlan.id);
    setRenamingSavedPlanName(savedPlan.name);
    setSavedPlansError("");
    setSavedPlansMessage("");
  }

  async function handleRenameSavedPlan(savedPlan: SavedPlannerPlan) {
    const name = renamingSavedPlanName.trim();
    if (!name) {
      setSavedPlansError("Enter a name for this saved plan.");
      return;
    }
    const updatedPlan = { ...savedPlan, name, updatedAt: new Date().toISOString() };
    const nextPlans = savedPlans.map((item) => item.id === savedPlan.id ? updatedPlan : item);
    setIsUpdatingSavedPlan(true);
    setSavedPlansError("");
    try {
      if (profileStorageConfigured && userId !== null && supabase !== null) {
        const { data, error } = await supabase
          .from("saved_planner_plans")
          .update({ name, updated_at: updatedPlan.updatedAt })
          .eq("id", savedPlan.id)
          .eq("user_id", userId)
          .eq("planner_type", kind)
          .select("id")
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (!data) throw new Error("That saved plan was not found in your profile.");
        cacheProfileSavedPlans(nextPlans);
      } else if (!persistSavedPlans(nextPlans)) {
        return;
      }
      setRenamingSavedPlanId(null);
      setSavedPlansMessage(profileStorageConfigured && userId ? "Saved plan renamed in your profile." : "Saved plan renamed.");
    } catch (error) {
      setSavedPlansError(`Could not rename this plan: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      setIsUpdatingSavedPlan(false);
    }
  }

  async function handleDeleteSavedPlan(savedPlan: SavedPlannerPlan) {
    if (!window.confirm(`Delete "${savedPlan.name}" from saved plans? This cannot be undone.`)) return;
    const nextPlans = savedPlans.filter((item) => item.id !== savedPlan.id);
    setIsUpdatingSavedPlan(true);
    setSavedPlansError("");
    try {
      if (profileStorageConfigured && userId !== null && supabase !== null) {
        const { data, error } = await supabase
          .from("saved_planner_plans")
          .delete()
          .eq("id", savedPlan.id)
          .eq("user_id", userId)
          .eq("planner_type", kind)
          .select("id")
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (!data) throw new Error("That saved plan was not found in your profile.");
        cacheProfileSavedPlans(nextPlans);
      } else if (!persistSavedPlans(nextPlans)) {
        return;
      }
      setSavedPlansMessage("Saved plan deleted.");
      setRenamingSavedPlanId(null);
    } catch (error) {
      setSavedPlansError(`Could not delete this plan: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      setIsUpdatingSavedPlan(false);
    }
  }

  const isTrip = kind === "trip";
  const tripPlan = plan as TripPlan;
  const monthlyPlan = plan as MonthlyPlan;
  const currency = plan.currency;
  const categories = [
    ...(isTrip ? tripCategories : monthlyCategories).map((category) => ({ ...category, isCustom: false })),
    ...(plan.customCategories ?? []).map((category) => ({
      ...category,
      icon: "✧",
      color: "slate",
      isCustom: true,
    })),
  ];
  const plannedTotal = Object.values(plan.allocations).reduce((sum, amount) => sum + amount, 0);
  const savings = !isTrip ? monthlyPlan.allocations.savings ?? 0 : 0;
  const plannedExpenses = plannedTotal - savings;
  const remaining = isTrip ? tripPlan.totalBudget - plannedTotal : monthlyPlan.monthlyIncome - plannedTotal;
  const perTraveler = isTrip ? plannedTotal / Math.max(1, tripPlan.travelers) : 0;

  function updateAllocation(categoryId: string, amount: number) {
    updatePlan({ allocations: { ...plan.allocations, [categoryId]: amount } });
  }

  function addCustomCategory() {
    const category = { id: `custom-${crypto.randomUUID()}`, name: "New category" };
    updatePlan({ customCategories: [...(plan.customCategories ?? []), category] });
  }

  function renameCustomCategory(categoryId: string, name: string) {
    updatePlan({
      customCategories: (plan.customCategories ?? []).map((category) =>
        category.id === categoryId ? { ...category, name } : category,
      ),
    });
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Event Budget Planner home" onClick={(event) => { event.preventDefault(); onHome(); }}>
          <span className="brand-mark">e.</span>
          <span>event budget planner</span>
        </a>
        <div className="planner-header-actions">
          {profileMenu}
          <button className="planner-back-button" type="button" onClick={onHome}>All planners</button>
        </div>
      </header>
      <main className="page-content planner-page">
        <section className="welcome-row">
          <div>
            <p className="eyebrow">{isTrip ? "A GOOD TRIP STARTS WITH A PLAN" : "MAKE YOUR MONEY WORK FOR YOU"}</p>
            <h1>{isTrip ? "Plan your next " : "Your month, "}<em>{isTrip ? "adventure." : "with intention."}</em></h1>
            <p className="subtitle">
              {isTrip ? "Estimate the big costs before you set off." : "Give every part of your monthly income a purpose."}
            </p>
          </div>
          <div className="plan-badge"><span>✦</span>{isTrip ? "Trip planner" : "Monthly planner"}</div>
        </section>

        <section className="panel saved-plans-panel">
          <div className="saved-plans-heading">
            <div>
              <h2>Saved plans</h2>
              <p>
                {!profileStorageConfigured
                  ? "Save snapshots on this device. Open them later or rename and delete them."
                  : !authReady
                    ? "Checking your profile..."
                    : userId
                      ? "Save snapshots to your profile and sync them across devices."
                      : "Save snapshots on this device. Sign in to sync them with your profile."}
              </p>
            </div>
            <div className="planner-saved-actions">
              {profileStorageConfigured && authReady && !userId && (
                <button className="profile-mode-button" type="button" onClick={onSignIn}>Sign in</button>
              )}
              <button
                className="profile-submit"
                type="button"
                onClick={openSavePlanDialog}
                disabled={!savedPlansReady || isSavingSavedPlan || isUpdatingSavedPlan}
              >
                {savedPlansReady ? "Save current plan" : "Loading saved plans..."}
              </button>
            </div>
          </div>
          {savedPlansError && <p className="saved-plans-message profile-error" role="alert">{savedPlansError}</p>}
          {savedPlansMessage && <p className="saved-plans-message" role="status">{savedPlansMessage}</p>}
          {savedPlans.length === 0 ? (
            <p className="saved-plans-empty">No saved plans yet. Save this plan to keep a snapshot.</p>
          ) : (
            <div className="saved-plan-list">
              {savedPlans.map((savedPlan) => (
                <article className="saved-plan-item" key={savedPlan.id}>
                  <div className="saved-plan-details">
                    {renamingSavedPlanId === savedPlan.id ? (
                      <input
                        className="saved-plan-name-input"
                        type="text"
                        value={renamingSavedPlanName}
                        onChange={(event) => setRenamingSavedPlanName(event.target.value)}
                        maxLength={120}
                        aria-label={`Rename ${savedPlan.name}`}
                      />
                    ) : (
                      <h3>{savedPlan.name}</h3>
                    )}
                    <p>{savedPlanSummary(savedPlan, kind)} · Saved {new Date(savedPlan.createdAt).toLocaleString()}</p>
                  </div>
                  <div className="saved-plan-actions">
                    {renamingSavedPlanId === savedPlan.id ? (
                      <>
                        <button className="profile-mode-button" type="button" onClick={() => handleRenameSavedPlan(savedPlan)} disabled={isUpdatingSavedPlan}>Save name</button>
                        <button className="profile-mode-button" type="button" onClick={() => setRenamingSavedPlanId(null)} disabled={isUpdatingSavedPlan}>Cancel</button>
                      </>
                    ) : (
                      <>
                        <button className="profile-mode-button" type="button" onClick={() => handleOpenSavedPlan(savedPlan)} disabled={isUpdatingSavedPlan || renamingSavedPlanId !== null}>Open</button>
                        <button className="profile-mode-button" type="button" onClick={() => beginRenameSavedPlan(savedPlan)} disabled={isUpdatingSavedPlan || renamingSavedPlanId !== null}>Rename</button>
                        <button className="saved-plan-delete" type="button" onClick={() => handleDeleteSavedPlan(savedPlan)} disabled={isUpdatingSavedPlan || renamingSavedPlanId !== null}>Delete</button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <div className="planner-layout">
          <div className="planner-main-column">
            {isTrip ? (
              <section className="panel planner-details-panel">
                <div className="section-heading">
                  <div className="step-number">01</div>
                  <div><h2>Trip details</h2><p>Start with the basics. You can fill in the budget as you go.</p></div>
                </div>
                <div className="planner-form-grid">
                  <label className="planner-field">
                    <span>Trip name</span>
                    <input type="text" placeholder="A week in the hills" value={tripPlan.tripName} onChange={(event) => updatePlan({ tripName: event.target.value })} />
                  </label>
                  <label className="planner-field">
                    <span>Destination</span>
                    <input type="text" placeholder="Where are you headed?" value={tripPlan.destination} onChange={(event) => updatePlan({ destination: event.target.value })} />
                  </label>
                  <label className="planner-field">
                    <span>Start date</span>
                    <input type="date" value={tripPlan.startDate} onChange={(event) => updatePlan({ startDate: event.target.value })} />
                  </label>
                  <label className="planner-field">
                    <span>End date</span>
                    <input type="date" value={tripPlan.endDate} min={tripPlan.startDate || undefined} onChange={(event) => updatePlan({ endDate: event.target.value })} />
                  </label>
                  <label className="planner-field">
                    <span>Travelers</span>
                    <input type="number" min="1" step="1" value={tripPlan.travelers} onChange={(event) => updatePlan({ travelers: Math.max(1, Math.floor(Number(event.target.value) || 1)) })} />
                  </label>
                  <div className="planner-budget-combo">
                    <label className="planner-field">
                      <span>Currency</span>
                      <select value={currency} onChange={(event) => updatePlan({ currency: event.target.value as CurrencyCode })}>
                        {currencies.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
                      </select>
                    </label>
                    <label className="planner-field">
                      <span>Total trip budget</span>
                      <AmountInput label="Total trip budget" value={tripPlan.totalBudget} onChange={(totalBudget) => updatePlan({ totalBudget })} />
                    </label>
                  </div>
                </div>
              </section>
            ) : (
              <section className="panel planner-details-panel">
                <div className="section-heading">
                  <div className="step-number">01</div>
                  <div><h2>Monthly details</h2><p>Set the month and income you want to plan around.</p></div>
                </div>
                <div className="planner-form-grid monthly-form-grid">
                  <label className="planner-field">
                    <span>Month</span>
                    <input type="month" value={monthlyPlan.month} onChange={(event) => updatePlan({ month: event.target.value })} />
                  </label>
                  <div className="planner-budget-combo">
                    <label className="planner-field">
                      <span>Currency</span>
                      <select value={currency} onChange={(event) => updatePlan({ currency: event.target.value as CurrencyCode })}>
                        {currencies.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
                      </select>
                    </label>
                    <label className="planner-field monthly-income-field">
                      <span>Monthly take-home income</span>
                      <AmountInput label="Monthly take-home income" value={monthlyPlan.monthlyIncome} onChange={(monthlyIncome) => updatePlan({ monthlyIncome })} />
                    </label>
                  </div>
                </div>
              </section>
            )}

            <section className="panel planner-details-panel">
              <div className="section-heading">
                <div className="step-number">02</div>
                <div>
                  <h2>{isTrip ? "Plan trip costs" : "Plan your categories"}</h2>
                  <p>{isTrip ? "Add an estimate for each part of your trip." : "Decide how much to set aside for each category."}</p>
                </div>
              </div>
              <div className="planner-category-grid">
                {categories.map((category) => (
                  <article className="planner-category-card" key={category.id}>
                    <div className="planner-category-heading">
                      <span className={`category-icon ${category.color}`}>{category.icon}</span>
                      {category.isCustom ? (
                        <input
                          className="category-name category-name-input planner-custom-category-name"
                          type="text"
                          value={category.name}
                          placeholder="Name your category"
                          maxLength={80}
                          onChange={(event) => renameCustomCategory(category.id, event.target.value)}
                          aria-label={`Name for ${category.name || "custom category"}`}
                        />
                      ) : (
                        <strong>{category.name}</strong>
                      )}
                    </div>
                    <label className="planner-category-input">
                      <span className="sr-only">{category.name} planned amount</span>
                      <AmountInput
                        label={`${category.name} planned amount`}
                        value={plan.allocations[category.id] ?? 0}
                        onChange={(amount) => updateAllocation(category.id, amount)}
                        placeholder="Add planned amount"
                      />
                    </label>
                  </article>
                ))}
                <button className="add-category-card" type="button" onClick={addCustomCategory}>
                  <span className="category-icon slate">+</span>
                  <span>Add custom category</span>
                </button>
              </div>
              {!isTrip && <p className="planner-inline-note">Savings are planned allocations, not tracked deposits or transactions.</p>}
            </section>
          </div>

          <aside className="planner-summary-column">
            <section className="panel planner-summary">
              <p className="eyebrow">{isTrip ? "TRIP AT A GLANCE" : "MONTH AT A GLANCE"}</p>
              <h2>{isTrip ? tripPlan.tripName || "Your trip" : "Your monthly plan"}</h2>
              {isTrip && tripPlan.destination && <p className="planner-summary-subtitle">{tripPlan.destination}</p>}
              <div className="planner-summary-stats">
                <article><span>{isTrip ? "Total budget" : "Take-home income"}</span><strong>{formatMoney(isTrip ? tripPlan.totalBudget : monthlyPlan.monthlyIncome, currency)}</strong></article>
                <article><span>{isTrip ? "Planned trip cost" : "Planned expenses"}</span><strong>{formatMoney(isTrip ? plannedTotal : plannedExpenses, currency)}</strong></article>
                {!isTrip && <article><span>Planned savings</span><strong>{formatMoney(savings, currency)}</strong></article>}
                <article className={remaining < 0 ? "planner-stat-over" : ""}><span>{isTrip ? remaining < 0 ? "Over budget" : "Budget remaining" : remaining < 0 ? "Over planned" : "Left to allocate"}</span><strong>{formatMoney(Math.abs(remaining), currency)}</strong></article>
                {isTrip && <article><span>Estimated per traveler</span><strong>{formatMoney(perTraveler, currency)}</strong></article>}
              </div>
            </section>
            {isTrip && tripPlan.startDate && tripPlan.endDate && (
              <p className="planner-inline-note planner-dates-note">{tripPlan.startDate} – {tripPlan.endDate}</p>
            )}
            {storageError && <p className="storage-warning" role="alert">{storageError}</p>}
            <p className="planner-local-note">This plan is saved in this browser. You can return to it from this device.</p>
          </aside>
        </div>
      </main>
      {isSaveDialogOpen && (
        <div className="save-plan-backdrop">
          <form
            className="save-plan-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="planner-save-title"
            onSubmit={handleSaveCurrentPlan}
          >
            <h2 id="planner-save-title">Name this plan</h2>
            <p>Choose a name so you can find this snapshot later.</p>
            <label className="auth-field">
              <span>Plan name</span>
              <input
                type="text"
                value={newSavedPlanName}
                onChange={(event) => {
                  setNewSavedPlanName(event.target.value);
                  setSaveNameError("");
                }}
                maxLength={120}
                autoFocus
                required
              />
            </label>
            {saveNameError && <p className="profile-message profile-error" role="alert">{saveNameError}</p>}
            {savedPlansError && <p className="profile-message profile-error" role="alert">{savedPlansError}</p>}
            <div className="save-plan-dialog-actions">
              <button className="profile-mode-button" type="button" onClick={() => setIsSaveDialogOpen(false)} disabled={isSavingSavedPlan}>Cancel</button>
              <button className="profile-submit" type="submit" disabled={!savedPlansReady || isSavingSavedPlan}>
                {isSavingSavedPlan ? "Saving..." : "Save plan"}
              </button>
            </div>
          </form>
        </div>
      )}
      <footer className="page-footer"><span>Made for moments that matter</span><span>✦</span><span>Event Budget Planner</span></footer>
    </div>
  );
}

function ProfilePage({
  onBack,
  profileMenu,
  onOpenPlanner,
  authReady,
  user,
  authMode,
  authEmail,
  authPassword,
  passwordConfirmation,
  authMessage,
  isAuthBusy,
  onAuthEmailChange,
  onAuthPasswordChange,
  onPasswordConfirmationChange,
  onAuthModeChange,
  onAuthSubmit,
  onPasswordResetSubmit,
  onPasswordUpdateSubmit,
  eventSavedPlans,
  userId,
}: ProfilePageProps) {
  const [plannerSavedPlans, setPlannerSavedPlans] = useState<ProfileSavedItem[]>([]);
  const [savedPlansError, setSavedPlansError] = useState("");
  const [isLoadingSavedPlans, setIsLoadingSavedPlans] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    let active = true;
    const kinds = ["trip", "monthly"] as const;
    const cachedPlans = kinds.flatMap((kind) => {
      const storageKey = kind === "trip" ? "gatherwell.trip-budget-plan" : "gatherwell.monthly-budget-plan";
      const result = loadSavedPlannerPlans(savedPlansStorageKeyForUser(storageKey, userId ?? undefined), kind);
      return result.plans.map((savedPlan): ProfileSavedItem => ({
        id: `${kind}:${savedPlan.id}`,
        name: savedPlan.name,
        kind,
        detail: savedPlanSummary(savedPlan, kind),
        createdAt: savedPlan.createdAt,
      }));
    });

    if (!profileStorageConfigured || !userId || !supabase) {
      setPlannerSavedPlans(cachedPlans);
      setIsLoadingSavedPlans(false);
      setSavedPlansError("");
      return () => {
        active = false;
      };
    }

    setIsLoadingSavedPlans(true);
    setSavedPlansError("");
    async function loadCloudPlans() {
      const { data, error } = await supabase!
        .from("saved_planner_plans")
        .select("id, name, planner_type, plan, created_at, updated_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (!active) return;
      if (error) {
        setPlannerSavedPlans(cachedPlans);
        setSavedPlansError(`Could not load trip and monthly plans: ${error.message}`);
        setIsLoadingSavedPlans(false);
        return;
      }

      const cloudPlans = (data ?? []).map((row): ProfileSavedItem | null => {
        if (!row || (row.planner_type !== "trip" && row.planner_type !== "monthly")) return null;
        const savedPlan = savedPlannerPlanFromRow(row, row.planner_type);
        if (!savedPlan) return null;
        return {
          id: `${row.planner_type}:${savedPlan.id}`,
          name: savedPlan.name,
          kind: row.planner_type,
          detail: savedPlanSummary(savedPlan, row.planner_type),
          createdAt: savedPlan.createdAt,
        };
      });
      if (cloudPlans.some((item) => item === null)) {
        setPlannerSavedPlans(cachedPlans);
        setSavedPlansError("A saved trip or monthly plan has an invalid format.");
        setIsLoadingSavedPlans(false);
        return;
      }
      const combined = new Map<string, ProfileSavedItem>();
      for (const item of cloudPlans) {
        if (item) combined.set(item.id, item);
      }
      for (const item of cachedPlans) {
        if (!combined.has(item.id)) combined.set(item.id, item);
      }
      setPlannerSavedPlans([...combined.values()]);
      setIsLoadingSavedPlans(false);
    }
    loadCloudPlans().catch((error: unknown) => {
      if (!active) return;
      setPlannerSavedPlans(cachedPlans);
      setSavedPlansError(`Could not load trip and monthly plans: ${error instanceof Error ? error.message : "unknown error"}`);
      setIsLoadingSavedPlans(false);
    });

    return () => {
      active = false;
    };
  }, [authReady, userId]);

  const allSavedPlans = [...eventSavedPlans, ...plannerSavedPlans]
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt));
  const plannerTitle: Record<ProfileSavedItem["kind"], string> = {
    event: "Event",
    trip: "Trip",
    monthly: "Monthly budget",
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Event Budget Planner home" onClick={(event) => { event.preventDefault(); onBack(); }}>
          <span className="brand-mark">e.</span>
          <span>event budget planner</span>
        </a>
        <div className="planner-header-actions">
          {profileMenu}
          <button className="planner-back-button" type="button" onClick={onBack}>Back to planner</button>
        </div>
      </header>
      <main className="page-content profile-page">
        <section className="welcome-row">
          <div>
            <p className="eyebrow">YOUR PLANNING SPACE</p>
            <h1>Your <em>profile.</em></h1>
            <p className="subtitle">
              {user
                ? "Your saved plans across event, trip, and monthly planners."
                : profileStorageConfigured
                  ? "Sign in to see your saved plans across devices."
                  : "Saved plans on this browser are shown below."}
            </p>
          </div>
        </section>

        {!profileStorageConfigured ? (
          <section className="profile-panel profile-setup">
            <h2>Cloud profile is not configured</h2>
            <p>Add your Supabase project URL and publishable key to <code>.env.local</code>, then apply the included database migrations to enable account sign-in and cloud sync.</p>
          </section>
        ) : !authReady ? (
          <section className="profile-panel" role="status">Checking your profile session...</section>
        ) : authMode === "updatePassword" ? (
          <form className="profile-panel profile-page-auth" onSubmit={onPasswordUpdateSubmit}>
            <div className="profile-copy">
              <h2>Set a new password</h2>
              <p>Choose a new password for your account.</p>
            </div>
            <div className="profile-fields">
              <label className="auth-field">
                <span>New password</span>
                <input type="password" autoComplete="new-password" value={authPassword} onChange={(event) => onAuthPasswordChange(event.target.value)} required />
              </label>
              <label className="auth-field">
                <span>Confirm new password</span>
                <input type="password" autoComplete="new-password" value={passwordConfirmation} onChange={(event) => onPasswordConfirmationChange(event.target.value)} required />
              </label>
              <div className="auth-actions">
                <button className="profile-submit" type="submit" disabled={isAuthBusy}>
                  {isAuthBusy ? "Updating..." : "Update password"}
                </button>
              </div>
            </div>
            {authMessage && <p className="profile-message" role="status">{authMessage}</p>}
          </form>
        ) : user ? (
          <section className="profile-panel profile-connected">
            <strong>Profile connected</strong>
            <span>{user.email ?? "Signed in"}</span>
            {authMessage && <p className="profile-message" role="status">{authMessage}</p>}
          </section>
        ) : authMode === "forgotPassword" ? (
          <form className="profile-panel profile-page-auth" onSubmit={onPasswordResetSubmit}>
            <div className="profile-copy">
              <h2>Reset your password</h2>
              <p>Enter your account email and we’ll send a password reset link if an account exists.</p>
            </div>
            <div className="profile-fields">
              <label className="auth-field">
                <span>Email</span>
                <input type="email" autoComplete="email" value={authEmail} onChange={(event) => onAuthEmailChange(event.target.value)} required />
              </label>
              <div className="auth-actions">
                <button className="profile-submit" type="submit" disabled={isAuthBusy}>
                  {isAuthBusy ? "Sending..." : "Send reset link"}
                </button>
                <button className="profile-mode-button" type="button" onClick={() => onAuthModeChange("signIn")} disabled={isAuthBusy}>
                  Back to sign in
                </button>
              </div>
            </div>
            {authMessage && <p className="profile-message" role="status">{authMessage}</p>}
          </form>
        ) : (
          <form className="profile-panel profile-page-auth" onSubmit={onAuthSubmit}>
            <div className="profile-copy">
              <h2>{authMode === "signIn" ? "Sign in to your profile" : "Create your profile"}</h2>
              <p>Your saved event, trip, and monthly plans will be available when you sign in on another device.</p>
            </div>
            <div className="profile-fields">
              <label className="auth-field">
                <span>Email</span>
                <input type="email" autoComplete="email" value={authEmail} onChange={(event) => onAuthEmailChange(event.target.value)} required />
              </label>
              <label className="auth-field">
                <span>Password</span>
                <input type="password" autoComplete={authMode === "signUp" ? "new-password" : "current-password"} value={authPassword} onChange={(event) => onAuthPasswordChange(event.target.value)} required />
              </label>
              <div className="auth-actions">
                <button className="profile-submit" type="submit" disabled={isAuthBusy}>
                  {isAuthBusy ? "Please wait..." : authMode === "signIn" ? "Sign in" : "Create account"}
                </button>
                <button className="profile-mode-button" type="button" onClick={() => onAuthModeChange(authMode === "signIn" ? "signUp" : "signIn")} disabled={isAuthBusy}>
                  {authMode === "signIn" ? "Create an account" : "I already have an account"}
                </button>
                {authMode === "signIn" && (
                  <button className="profile-mode-button" type="button" onClick={() => onAuthModeChange("forgotPassword")} disabled={isAuthBusy}>
                    Forgot password?
                  </button>
                )}
              </div>
            </div>
            {authMessage && <p className="profile-message" role="status">{authMessage}</p>}
          </form>
        )}

        <section className="panel saved-plans-panel profile-saved-plans">
          <div className="saved-plans-heading">
            <div>
              <h2>Saved plans</h2>
              <p>{user ? "Your saved plans are linked to this profile." : "Plans saved on this browser are shown here. Sign in to sync plans across devices."}</p>
            </div>
          </div>
          {savedPlansError && <p className="saved-plans-message profile-error" role="alert">{savedPlansError}</p>}
          {isLoadingSavedPlans && <p className="saved-plans-empty" role="status">Loading trip and monthly plans...</p>}
          {allSavedPlans.length === 0 && !isLoadingSavedPlans ? (
            <p className="saved-plans-empty">No saved plans yet. Save a plan from any planner to see it here.</p>
          ) : (
            <div className="saved-plan-list">
              {allSavedPlans.map((savedPlan) => (
                <article className="saved-plan-item profile-saved-plan" key={`${savedPlan.kind}:${savedPlan.id}`}>
                  <div className="saved-plan-details">
                    <span className="profile-plan-kind">{plannerTitle[savedPlan.kind]}</span>
                    <h3>{savedPlan.name}</h3>
                    <p>{savedPlan.detail} · Saved {new Date(savedPlan.createdAt).toLocaleString()}</p>
                  </div>
                  <div className="saved-plan-actions">
                    <button className="profile-mode-button" type="button" onClick={() => onOpenPlanner(savedPlan.kind)}>Open planner</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
      <footer className="page-footer"><span>Made for moments that matter</span><span>✦</span><span>Event Budget Planner</span></footer>
    </div>
  );
}

export { PlannerHome, PlannerPage, ProfileMenu, ProfilePage };

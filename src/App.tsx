import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import HelpChatbot from "./HelpChatbot";
import { PlannerHome, PlannerPage, ProfileMenu, ProfilePage } from "./PlanningPages";
import type { PlannerScreen, ProfileAuthMode } from "./PlanningPages";
import { profileStorageConfigured, supabase } from "./lib/supabase";

type EventType = "Wedding" | "Birthday" | "Corporate" | "Other";
type CurrencyCode = "INR" | "USD" | "GBP";

type Category = {
  id: string;
  name: string;
  icon: string;
  color: string;
};

type CustomCategory = {
  id: string;
  eventType: EventType;
  name: string;
};

type Plan = {
  eventType: EventType;
  totalBudget: number;
  currency: CurrencyCode;
  allocations: Record<string, number>;
  selectedCategories: string[];
  customCategories: CustomCategory[];
};

type SavedPlan = {
  id: string;
  name: string;
  plan: Plan;
  createdAt: string;
  updatedAt: string;
};

type SavedPlanRow = {
  id: string;
  name: string;
  plan: Plan;
  created_at: string;
  updated_at: string;
};

const STORAGE_KEY = "gatherwell.event-budget-plan";
const PROFILE_TABLE = "user_budget_plans";
const SAVED_PLANS_TABLE = "saved_budget_plans";

function savedPlansStorageKeyForUser(userId?: string): string {
  return `${STORAGE_KEY}:saved-plans${userId ? `:${userId}` : ""}`;
}

function createDefaultPlan(): Plan {
  return {
    eventType: "Wedding",
    totalBudget: 0,
    currency: "INR",
    allocations: {},
    selectedCategories: [],
    customCategories: [],
  };
}

function storageKeyForUser(userId?: string): string {
  return userId ? `${STORAGE_KEY}:${userId}` : STORAGE_KEY;
}

const eventTypes: { name: EventType; icon: string; note: string }[] = [
  { name: "Wedding", icon: "✳", note: "A day to remember" },
  { name: "Birthday", icon: "✷", note: "Make a wish" },
  { name: "Corporate", icon: "▦", note: "Bring people together" },
  { name: "Other", icon: "✦", note: "Something special" },
];

const categoryCatalog: Record<EventType, Category[]> = {
  Wedding: [
    { id: "venue", name: "Venue", icon: "⌂", color: "sage" },
    { id: "catering", name: "Food & drinks", icon: "◒", color: "peach" },
    { id: "decor", name: "Decorations", icon: "✿", color: "rose" },
    { id: "gold", name: "Gold & jewellery", icon: "◇", color: "gold" },
    { id: "attire", name: "Outfits", icon: "✧", color: "lavender" },
    { id: "photo", name: "Photo & video", icon: "▧", color: "blue" },
    { id: "music", name: "Music", icon: "♫", color: "mint" },
    { id: "flowers", name: "Flowers", icon: "❋", color: "pink" },
    { id: "transport", name: "Transport", icon: "↗", color: "sand" },
    { id: "other", name: "Other", icon: "＋", color: "slate" },
  ],
  Birthday: [
    { id: "venue", name: "Venue", icon: "⌂", color: "sage" },
    { id: "food", name: "Food & drinks", icon: "◒", color: "peach" },
    { id: "cake", name: "Cake & sweets", icon: "✿", color: "rose" },
    { id: "decor", name: "Decorations", icon: "✧", color: "gold" },
    { id: "gifts", name: "Gifts", icon: "◇", color: "lavender" },
    { id: "music", name: "Entertainment", icon: "♫", color: "mint" },
    { id: "photo", name: "Photo & video", icon: "▧", color: "blue" },
    { id: "other", name: "Other", icon: "＋", color: "slate" },
  ],
  Corporate: [
    { id: "venue", name: "Venue", icon: "⌂", color: "sage" },
    { id: "catering", name: "Food & drinks", icon: "◒", color: "peach" },
    { id: "av", name: "AV & equipment", icon: "▦", color: "rose" },
    { id: "decor", name: "Decorations", icon: "✿", color: "gold" },
    { id: "speakers", name: "Speakers", icon: "✧", color: "lavender" },
    { id: "travel", name: "Travel", icon: "↗", color: "blue" },
    { id: "team", name: "Team activities", icon: "♫", color: "mint" },
    { id: "other", name: "Other", icon: "＋", color: "slate" },
  ],
  Other: [
    { id: "venue", name: "Venue", icon: "⌂", color: "sage" },
    { id: "food", name: "Food & drinks", icon: "◒", color: "peach" },
    { id: "decor", name: "Decorations", icon: "✿", color: "rose" },
    { id: "entertainment", name: "Entertainment", icon: "♫", color: "gold" },
    { id: "photo", name: "Photo & video", icon: "▧", color: "lavender" },
    { id: "transport", name: "Transport", icon: "↗", color: "blue" },
    { id: "other", name: "Other", icon: "＋", color: "slate" },
  ],
};

const chartColors = ["#71816a", "#d0a557", "#d88c76", "#8d7b9d", "#8aa9ad", "#d49a9d", "#a9aa75", "#c18a61"];

function isCustomCategory(value: unknown): value is CustomCategory {
  if (!value || typeof value !== "object") return false;
  const category = value as Partial<CustomCategory>;
  return (
    typeof category.id === "string" &&
    typeof category.name === "string" &&
    eventTypes.some((event) => event.name === category.eventType)
  );
}

function isPlan(value: unknown): value is Plan {
  if (!value || typeof value !== "object") return false;
  const plan = value as Partial<Plan>;
  return (
    eventTypes.some((event) => event.name === plan.eventType) &&
    typeof plan.totalBudget === "number" &&
    plan.totalBudget >= 0 &&
    ["INR", "USD", "GBP"].includes(plan.currency ?? "") &&
    !!plan.allocations &&
    typeof plan.allocations === "object" &&
    Array.isArray(plan.selectedCategories) &&
    plan.selectedCategories.every((id) => typeof id === "string") &&
    (plan.customCategories === undefined ||
      (Array.isArray(plan.customCategories) && plan.customCategories.every(isCustomCategory)))
  );
}

function isSavedPlan(value: unknown): value is SavedPlan {
  if (!value || typeof value !== "object") return false;
  const savedPlan = value as Partial<SavedPlan>;
  return (
    typeof savedPlan.id === "string" &&
    typeof savedPlan.name === "string" &&
    isPlan(savedPlan.plan) &&
    typeof savedPlan.createdAt === "string" &&
    typeof savedPlan.updatedAt === "string"
  );
}

function savedPlanFromRow(value: unknown): SavedPlan | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<SavedPlanRow>;
  if (
    typeof row.id !== "string" ||
    typeof row.name !== "string" ||
    !isPlan(row.plan) ||
    typeof row.created_at !== "string" ||
    typeof row.updated_at !== "string"
  ) {
    return null;
  }
  return {
    id: row.id,
    name: row.name,
    plan: { ...row.plan, customCategories: row.plan.customCategories ?? [] },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function loadSavedPlans(key: string): SavedPlan[] {
  const saved = window.localStorage.getItem(key);
  if (!saved) return [];
  const parsed: unknown = JSON.parse(saved);
  if (!Array.isArray(parsed) || !parsed.every(isSavedPlan)) {
    throw new Error("Saved plan history is not valid.");
  }
  return parsed.map((item) => ({
    ...item,
    plan: { ...item.plan, customCategories: item.plan.customCategories ?? [] },
  }));
}

function loadSavedPlan(key: string): Plan | null {
  const saved = window.localStorage.getItem(key);
  if (!saved) return null;
  const parsed: unknown = JSON.parse(saved);
  if (!isPlan(parsed)) throw new Error("Saved plan data is not valid.");
  return { ...parsed, customCategories: parsed.customCategories ?? [] };
}

function loadPlan(key = STORAGE_KEY): Plan {
  return loadSavedPlan(key) ?? createDefaultPlan();
}

function formatMoney(value: number, currency: CurrencyCode): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatAmountInput(value: number): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 20 }).format(value);
}

function restoreAmountInputCursor(input: HTMLInputElement, formattedValue: string, digitsBeforeCursor: number) {
  requestAnimationFrame(() => {
    let digitsSeen = 0;
    let nextCursorPosition = 0;
    while (nextCursorPosition < formattedValue.length && digitsSeen < digitsBeforeCursor) {
      if (/\d/.test(formattedValue[nextCursorPosition])) digitsSeen += 1;
      nextCursorPosition += 1;
    }
    input.setSelectionRange(nextCursorPosition, nextCursorPosition);
  });
}

function App() {
  const [initialState] = useState(() => {
    try {
      return {
        plan: loadPlan(),
        message: "",
      };
    } catch (error) {
      return {
        plan: createDefaultPlan(),
        message: error instanceof SyntaxError
          ? "Your saved plan could not be read. Changes will be saved over it."
          : `Your saved plan could not be loaded: ${error instanceof Error ? error.message : "unknown error"}`,
      };
    }
  });
  const [initialSavedPlans] = useState(() => {
    try {
      return { plans: loadSavedPlans(savedPlansStorageKeyForUser()), message: "" };
    } catch (error) {
      return {
        plans: [] as SavedPlan[],
        message: `Could not load saved plans: ${error instanceof Error ? error.message : "unknown error"}`,
      };
    }
  });
  const [plan, setPlan] = useState<Plan>(initialState.plan);
  const [activePlanner, setActivePlanner] = useState<PlannerScreen>("home");
  const [plannerBeforeProfile, setPlannerBeforeProfile] = useState<PlannerScreen>("home");
  const [storageMessage, setStorageMessage] = useState(initialState.message);
  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>(initialSavedPlans.plans);
  const [savedPlansReady, setSavedPlansReady] = useState(!profileStorageConfigured);
  const [savedPlansError, setSavedPlansError] = useState(initialSavedPlans.message);
  const [savedPlansMessage, setSavedPlansMessage] = useState("");
  const [isSavingSavedPlan, setIsSavingSavedPlan] = useState(false);
  const [isSavePlanDialogOpen, setIsSavePlanDialogOpen] = useState(false);
  const [newSavedPlanName, setNewSavedPlanName] = useState("");
  const [savePlanNameError, setSavePlanNameError] = useState("");
  const [isUpdatingSavedPlan, setIsUpdatingSavedPlan] = useState(false);
  const [editingSavedPlanId, setEditingSavedPlanId] = useState<string | null>(null);
  const [planBeforeSavedPlanEdit, setPlanBeforeSavedPlanEdit] = useState<Plan | null>(null);
  const [renamingSavedPlanId, setRenamingSavedPlanId] = useState<string | null>(null);
  const [editingSavedPlanName, setEditingSavedPlanName] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!profileStorageConfigured);
  const [profileReady, setProfileReady] = useState(!profileStorageConfigured);
  const [authMode, setAuthMode] = useState<ProfileAuthMode>("signIn");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [isAuthBusy, setIsAuthBusy] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const signedInBefore = useRef(false);
  const activeProfileUserId = useRef<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY") {
        setAuthMode("updatePassword");
        setAuthPassword("");
        setPasswordConfirmation("");
        setAuthMessage("");
        setActivePlanner("profile");
      }
      const nextUser = session?.user ?? null;
      const nextUserId = nextUser?.id ?? null;
      if (nextUserId !== activeProfileUserId.current) {
        activeProfileUserId.current = nextUserId;
        setSavedPlans([]);
        setSavedPlansReady(false);
        setSavedPlansError("");
        setEditingSavedPlanId(null);
        setPlanBeforeSavedPlanEdit(null);
        setRenamingSavedPlanId(null);
        if (nextUser) {
          signedInBefore.current = true;
        } else if (signedInBefore.current) {
          signedInBefore.current = false;
          setPlan(createDefaultPlan());
          setAuthMessage("Signed out. Your profile plan remains saved.");
        }
        setProfileReady(!nextUser);
      }
      setUser(nextUser);
      setAuthReady(true);
    });
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setAuthMessage(`Could not check your profile session: ${error.message}`);
        setAuthReady(true);
        return;
      }
      const sessionUser = data.session?.user ?? null;
      activeProfileUserId.current = sessionUser?.id ?? null;
      if (sessionUser) signedInBefore.current = true;
      setUser(sessionUser);
      setAuthReady(true);
      setProfileReady(!sessionUser);
    }).catch((error: unknown) => {
      if (!active) return;
      setAuthMessage(`Could not check your profile session: ${error instanceof Error ? error.message : "unknown error"}`);
      setAuthReady(true);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (supabase === null || !authReady) return;
    if (user === null) {
      setProfileReady(true);
      return;
    }

    const client: SupabaseClient = supabase;
    const currentUser: User = user;
    let active = true;
    const guestPlan = plan;
    setProfileReady(false);
    setProfileError("");

    async function loadProfile() {
      let cachedPlan: Plan | null;
      try {
        cachedPlan = loadSavedPlan(storageKeyForUser(currentUser.id));
      } catch (error) {
        setProfileError(`Could not read the cached profile plan: ${error instanceof Error ? error.message : "unknown error"}`);
        return;
      }
      const { data, error } = await client
        .from(PROFILE_TABLE)
        .select("plan")
        .eq("user_id", currentUser.id)
        .maybeSingle();

      if (!active) return;
      if (error) {
        if (cachedPlan) setPlan(cachedPlan);
        setProfileError(`Could not load your profile plan: ${error.message}`);
        return;
      }
      if (data) {
        if (!isPlan(data.plan)) {
          setProfileError("The saved profile plan has an invalid format. It was not overwritten.");
          return;
        }
        setPlan({ ...data.plan, customCategories: data.plan.customCategories ?? [] });
      } else {
        const { error: saveError } = await client
          .from(PROFILE_TABLE)
          .upsert({ user_id: currentUser.id, plan: cachedPlan ?? guestPlan }, { onConflict: "user_id" });
        if (!active) return;
        if (saveError) {
          if (cachedPlan) setPlan(cachedPlan);
          setProfileError(`Could not save your current plan to your profile: ${saveError.message}`);
          return;
        }
        try {
          window.localStorage.removeItem(STORAGE_KEY);
        } catch {
          setStorageMessage("Your profile plan is saved, but the browser copy could not be removed.");
        }
        const planToSave = cachedPlan ?? guestPlan;
        setPlan(planToSave);
        setAuthMessage(cachedPlan ? "Your device copy was saved to your profile." : "Your current plan was saved to your profile.");
      }
      setProfileReady(true);
    }

    loadProfile().catch((error: unknown) => {
      if (!active) return;
      setProfileError(`Could not load your profile plan: ${error instanceof Error ? error.message : "unknown error"}`);
    });

    return () => {
      active = false;
    };
  }, [authReady, user?.id]);

  useEffect(() => {
    if (!authReady) return;

    let active = true;
    const cacheKey = savedPlansStorageKeyForUser(user?.id);
    let cachedPlans: SavedPlan[] = [];
    let cacheError = "";
    try {
      cachedPlans = loadSavedPlans(cacheKey);
    } catch (error) {
      cacheError = `Could not read the saved-plan cache: ${error instanceof Error ? error.message : "unknown error"}`;
    }

    if (supabase === null || user === null) {
      setSavedPlans(cachedPlans);
      setSavedPlansError(cacheError);
      setSavedPlansReady(true);
      return () => {
        active = false;
      };
    }

    const client: SupabaseClient = supabase;
    const currentUser: User = user;
    setSavedPlansReady(false);
    setSavedPlansError(cacheError);

    async function loadProfileSavedPlans() {
      let guestPlans: SavedPlan[] = [];
      let guestError = "";
      try {
        guestPlans = loadSavedPlans(savedPlansStorageKeyForUser());
      } catch (error) {
        guestError = `Could not read guest saved plans: ${error instanceof Error ? error.message : "unknown error"}`;
      }

      const { data, error } = await client
        .from(SAVED_PLANS_TABLE)
        .select("id, name, plan, created_at, updated_at")
        .eq("user_id", currentUser.id)
        .order("created_at", { ascending: false });

      if (!active) return;
      if (error) {
        setSavedPlans(cachedPlans);
        setSavedPlansError(`Could not load saved plans: ${error.message}${cacheError ? ` ${cacheError}` : ""}`);
        setSavedPlansReady(true);
        return;
      }

      const remotePlans = (data ?? []).map(savedPlanFromRow);
      if (remotePlans.some((savedPlan) => savedPlan === null)) {
        setSavedPlans(cachedPlans);
        setSavedPlansError("A saved plan has an invalid format. It was not overwritten.");
        setSavedPlansReady(true);
        return;
      }

      const validRemotePlans = remotePlans.filter((savedPlan): savedPlan is SavedPlan => savedPlan !== null);
      const mergedPlans = new Map(validRemotePlans.map((savedPlan) => [savedPlan.id, savedPlan]));
      for (const savedPlan of [...cachedPlans, ...guestPlans]) {
        if (!mergedPlans.has(savedPlan.id)) mergedPlans.set(savedPlan.id, savedPlan);
      }
      const plansToMigrate = [...mergedPlans.values()].filter(
        (savedPlan) => !validRemotePlans.some((remotePlan) => remotePlan.id === savedPlan.id),
      );

      if (plansToMigrate.length > 0) {
        const { error: saveError } = await client.from(SAVED_PLANS_TABLE).insert(
          plansToMigrate.map((savedPlan) => ({
            id: savedPlan.id,
            user_id: currentUser.id,
            name: savedPlan.name,
            plan: savedPlan.plan,
            created_at: savedPlan.createdAt,
            updated_at: savedPlan.updatedAt,
          })),
        );
        if (!active) return;
        if (saveError) {
          setSavedPlans([...mergedPlans.values()].sort((first, second) => second.createdAt.localeCompare(first.createdAt)));
          setSavedPlansError(`Could not sync saved plans to your profile: ${saveError.message}${guestError ? ` ${guestError}` : ""}`);
          setSavedPlansReady(true);
          return;
        }
      }

      const syncedPlans = [...mergedPlans.values()].sort((first, second) => second.createdAt.localeCompare(first.createdAt));
      setSavedPlans(syncedPlans);
      try {
        window.localStorage.setItem(cacheKey, JSON.stringify(syncedPlans));
        if (guestPlans.length > 0) window.localStorage.removeItem(savedPlansStorageKeyForUser());
        setSavedPlansError("");
      } catch {
        setSavedPlansError("Saved plans are in your profile, but the browser cache could not be updated.");
      }
      if (guestError) setSavedPlansError(guestError);
      setSavedPlansReady(true);
    }

    loadProfileSavedPlans().catch((error: unknown) => {
      if (!active) return;
      setSavedPlans(cachedPlans);
      setSavedPlansError(`Could not load saved plans: ${error instanceof Error ? error.message : "unknown error"}`);
      setSavedPlansReady(true);
    });

    return () => {
      active = false;
    };
  }, [authReady, user?.id]);

  useEffect(() => {
    if (editingSavedPlanId) return;
    if (user && !profileReady && !profileError) return;
    try {
      window.localStorage.setItem(storageKeyForUser(user?.id), JSON.stringify(plan));
      setStorageMessage("");
    } catch {
      setStorageMessage("This plan could not be saved in this browser. Check your available storage.");
      return;
    }
    if (supabase === null || user === null || !profileReady) return;

    const client: SupabaseClient = supabase;
    const currentUser: User = user;
    let active = true;
    setIsSavingProfile(true);
    const saveTimeout = window.setTimeout(() => {
      async function saveProfile() {
        try {
          const { error } = await client
            .from(PROFILE_TABLE)
            .upsert({ user_id: currentUser.id, plan }, { onConflict: "user_id" });
          if (!active) return;
          setIsSavingProfile(false);
          if (error) {
            setProfileError(`Could not save your profile plan: ${error.message}`);
          } else {
            setProfileError("");
          }
        } catch (error) {
          if (!active) return;
          setIsSavingProfile(false);
          setProfileError(`Could not save your profile plan: ${error instanceof Error ? error.message : "unknown error"}`);
        }
      }
      void saveProfile();
    }, 500);
    return () => {
      active = false;
      window.clearTimeout(saveTimeout);
    };
  }, [editingSavedPlanId, plan, profileError, profileReady, user?.id]);

  const categories = [
    ...categoryCatalog[plan.eventType].map((category) => ({
      ...category,
      id: `${plan.eventType.toLowerCase()}-${category.id}`,
      isCustom: false,
    })),
    ...plan.customCategories
      .filter((category) => category.eventType === plan.eventType)
      .map((category) => ({
        ...category,
        icon: "✧",
        color: "slate",
        isCustom: true,
      })),
  ];
  const selectedCategories = plan.selectedCategories.filter((id) => categories.some((category) => category.id === id));
  const selectedTotal = selectedCategories.reduce(
    (sum, categoryId) => sum + (plan.allocations[categoryId] ?? 0),
    0,
  );
  const selectedCategoryDetails = selectedCategories
    .map((id) => categories.find((category) => category.id === id))
    .filter((category): category is (typeof categories)[number] => category !== undefined);
  const remaining = plan.totalBudget - selectedTotal;
  const utilization = plan.totalBudget > 0 ? (selectedTotal / plan.totalBudget) * 100 : 0;
  const emailSubject = `${plan.eventType} budget plan`;
  const emailBody = [
    `Event: ${plan.eventType}`,
    `Currency: ${plan.currency}`,
    `Total budget: ${formatMoney(plan.totalBudget, plan.currency)}`,
    `Planned total: ${formatMoney(selectedTotal, plan.currency)}`,
    `${remaining < 0 ? "Over budget" : "Remaining"}: ${formatMoney(Math.abs(remaining), plan.currency)}`,
    "",
    "Category estimates:",
    ...(selectedCategoryDetails.length
      ? selectedCategoryDetails.map((category) => `- ${category.name}: ${formatMoney(plan.allocations[category.id] ?? 0, plan.currency)}`)
      : ["- No categories selected"]),
  ].join("\n");
  const emailShareUrl = `mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;
  const chartBackground = useMemo(() => {
    if (selectedTotal <= 0) {
      return "conic-gradient(#e9e7e1 0% 100%)";
    }
    const chartTotal = plan.totalBudget > 0 ? Math.max(selectedTotal, plan.totalBudget) : selectedTotal;
    let current = 0;
    const slices = selectedCategories
      .map((id, index) => {
        const amount = plan.allocations[id] ?? 0;
        if (amount <= 0) return null;
        const start = current;
        current += (amount / chartTotal) * 100;
        return `${chartColors[index % chartColors.length]} ${start}% ${current}%`;
      })
      .filter((slice): slice is string => slice !== null);
    if (plan.totalBudget > selectedTotal) {
      slices.push(`#e9e7e1 ${current}% 100%`);
    }
    return `conic-gradient(${slices.join(", ")})`;
  }, [plan.allocations, plan.totalBudget, selectedCategories, selectedTotal]);
  const savedPlanActionsDisabled = !savedPlansReady || (user !== null && !profileReady);

  function openProfile() {
    if (activePlanner !== "profile") setPlannerBeforeProfile(activePlanner);
    setActivePlanner("profile");
  }

  function openPasswordChange() {
    if (activePlanner !== "profile") setPlannerBeforeProfile(activePlanner);
    setAuthMode("updatePassword");
    setAuthPassword("");
    setPasswordConfirmation("");
    setAuthMessage("");
    setActivePlanner("profile");
  }

  const eventSavedMenuItems = savedPlans.map((savedPlan) => ({
    id: savedPlan.id,
    name: savedPlan.name,
    detail: `${savedPlan.plan.eventType} · ${formatMoney(savedPlan.plan.totalBudget, savedPlan.plan.currency)} budget`,
  }));
  const profileMenu = (
    <ProfileMenu
      user={user}
      authReady={authReady}
      isAuthBusy={isAuthBusy}
      eventSavedPlans={eventSavedMenuItems}
      onOpenSavedEvent={(savedPlanId) => {
        const savedPlan = savedPlans.find((item) => item.id === savedPlanId);
        if (!savedPlan) return;
        setPlan(savedPlan.plan);
        setSavedPlansMessage(`Opened "${savedPlan.name}".`);
        setActivePlanner("event");
      }}
      onOpenProfile={openProfile}
      onChangePassword={openPasswordChange}
      onSignOut={handleSignOut}
    />
  );

  if (activePlanner === "home") {
    return (
      <>
        <PlannerHome onSelect={setActivePlanner} profileMenu={profileMenu} />
        <HelpChatbot />
      </>
    );
  }
  if (activePlanner === "trip" || activePlanner === "monthly") {
    return (
      <>
        <PlannerPage
          kind={activePlanner}
          onHome={() => setActivePlanner("home")}
          profileMenu={profileMenu}
          authReady={authReady}
          userId={user?.id ?? null}
          onSignIn={openProfile}
        />
        <HelpChatbot />
      </>
    );
  }
  if (activePlanner === "profile") {
    return (
      <>
        <ProfilePage
          onBack={() => setActivePlanner(plannerBeforeProfile)}
          profileMenu={profileMenu}
          onOpenPlanner={(kind) => setActivePlanner(kind)}
          authReady={authReady}
          user={user}
          authMode={authMode}
          authEmail={authEmail}
          authPassword={authPassword}
          passwordConfirmation={passwordConfirmation}
          authMessage={authMessage}
          isAuthBusy={isAuthBusy}
          onAuthEmailChange={setAuthEmail}
          onAuthPasswordChange={setAuthPassword}
          onPasswordConfirmationChange={setPasswordConfirmation}
          onAuthModeChange={(mode) => {
            setAuthMode(mode);
            setAuthMessage("");
          }}
          onAuthSubmit={handleAuthSubmit}
          onPasswordResetSubmit={handlePasswordResetSubmit}
          onPasswordUpdateSubmit={handlePasswordUpdateSubmit}
          userId={user?.id ?? null}
          eventSavedPlans={savedPlans.map((savedPlan) => ({
            id: savedPlan.id,
            name: savedPlan.name,
            kind: "event" as const,
            detail: `${savedPlan.plan.eventType} · ${formatMoney(savedPlan.plan.totalBudget, savedPlan.plan.currency)} budget`,
            createdAt: savedPlan.createdAt,
          }))}
        />
        <HelpChatbot />
      </>
    );
  }

  function updatePlan(patch: Partial<Plan>) {
    setPlan((current) => ({ ...current, ...patch }));
  }

  function toggleCategory(categoryId: string) {
    const updated = plan.selectedCategories.includes(categoryId)
      ? plan.selectedCategories.filter((id) => id !== categoryId)
      : [...plan.selectedCategories, categoryId];
    updatePlan({ selectedCategories: updated });
  }

  function updateAllocation(categoryId: string, value: string) {
    const normalizedValue = value.replace(/,/g, "");
    const amount = normalizedValue === "" ? 0 : Math.max(0, Number(normalizedValue));
    updatePlan({ allocations: { ...plan.allocations, [categoryId]: Number.isFinite(amount) ? amount : 0 } });
  }

  function handleAllocationChange(categoryId: string, input: HTMLInputElement) {
    const cursorPosition = input.selectionStart ?? input.value.length;
    const digitsBeforeCursor = input.value.slice(0, cursorPosition).replace(/\D/g, "").length;
    const normalizedValue = input.value.replace(/,/g, "");
    updateAllocation(categoryId, normalizedValue);

    const amount = normalizedValue === "" ? 0 : Number(normalizedValue);
    const formattedValue = normalizedValue === "" || !Number.isFinite(amount) ? "" : formatAmountInput(amount);
    restoreAmountInputCursor(input, formattedValue, digitsBeforeCursor);
  }

  function handleTotalBudgetChange(input: HTMLInputElement) {
    const cursorPosition = input.selectionStart ?? input.value.length;
    const digitsBeforeCursor = input.value.slice(0, cursorPosition).replace(/\D/g, "").length;
    const normalizedValue = input.value.replace(/,/g, "");
    const amount = normalizedValue === "" ? 0 : Math.max(0, Number(normalizedValue) || 0);
    updatePlan({ totalBudget: amount });

    const formattedValue = normalizedValue === "" ? "" : formatAmountInput(amount);
    restoreAmountInputCursor(input, formattedValue, digitsBeforeCursor);
  }

  function addCustomCategory() {
    const category: CustomCategory = {
      id: `custom-${crypto.randomUUID()}`,
      eventType: plan.eventType,
      name: "New category",
    };
    updatePlan({
      customCategories: [...plan.customCategories, category],
      selectedCategories: [...plan.selectedCategories, category.id],
    });
  }

  function renameCustomCategory(categoryId: string, name: string) {
    updatePlan({
      customCategories: plan.customCategories.map((category) =>
        category.id === categoryId ? { ...category, name } : category,
      ),
    });
  }

  function startFreshPlan() {
    const confirmed = window.confirm(
      "Start a fresh plan? This clears all amounts, selected categories, and custom categories. Your event and currency will stay the same.",
    );
    if (!confirmed) return;
    updatePlan({
      totalBudget: 0,
      allocations: {},
      selectedCategories: [],
      customCategories: [],
    });
  }

  async function handleAuthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    if (authMode !== "signIn" && authMode !== "signUp") return;
    setIsAuthBusy(true);
    setAuthMessage("");
    setProfileError("");
    try {
      const { data, error } = authMode === "signIn"
        ? await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword })
        : await supabase.auth.signUp({ email: authEmail, password: authPassword });
      const existingAccount = authMode === "signUp" && (
        error?.code === "user_already_exists" ||
        data.user?.identities?.length === 0
      );
      if (existingAccount) {
        setAuthMode("signIn");
        setAuthPassword("");
        setAuthMessage("An account with this email already exists. Sign in or use Forgot password.");
      } else if (error) {
        setAuthMessage(error.message);
      } else if (authMode === "signUp" && !data.session) {
        setAuthMessage("Account created. Check your email to confirm it, then sign in.");
      } else {
        setAuthMessage("Signed in. Loading your profile...");
      }
    } catch (error) {
      setAuthMessage(`Could not complete sign-in: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      setIsAuthBusy(false);
    }
  }

  async function handlePasswordResetSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setIsAuthBusy(true);
    setAuthMessage("");
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(authEmail.trim(), {
        redirectTo: window.location.origin,
      });
      setAuthMessage(error
        ? `Could not send a password reset email: ${error.message}`
        : "If an account exists for that email, you’ll receive a password reset link.");
    } catch (error) {
      setAuthMessage(`Could not request a password reset: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      setIsAuthBusy(false);
    }
  }

  async function handlePasswordUpdateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    if (authPassword !== passwordConfirmation) {
      setAuthMessage("The passwords do not match.");
      return;
    }
    setIsAuthBusy(true);
    setAuthMessage("");
    try {
      const { error } = await supabase.auth.updateUser({ password: authPassword });
      if (error) {
        setAuthMessage(`Could not update your password: ${error.message}`);
        return;
      }
      setAuthMode("signIn");
      setAuthPassword("");
      setPasswordConfirmation("");
      setAuthMessage("Your password has been updated.");
    } catch (error) {
      setAuthMessage(`Could not update your password: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      setIsAuthBusy(false);
    }
  }

  async function handleSignOut() {
    if (!supabase) return;
    setIsAuthBusy(true);
    setAuthMessage("");
    try {
      const { error } = await supabase.auth.signOut();
      if (error) setAuthMessage(`Could not sign out: ${error.message}`);
    } catch (error) {
      setAuthMessage(`Could not sign out: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      setIsAuthBusy(false);
    }
  }

  function cacheSavedPlans(nextPlans: SavedPlan[]) {
    setSavedPlans(nextPlans);
    try {
      window.localStorage.setItem(savedPlansStorageKeyForUser(user?.id), JSON.stringify(nextPlans));
      setSavedPlansError("");
    } catch {
      setSavedPlansError("The saved plans could not be cached in this browser.");
    }
  }

  function openSavePlanDialog() {
    setNewSavedPlanName(`${plan.eventType} - ${new Date().toLocaleDateString()}`);
    setSavePlanNameError("");
    setIsSavePlanDialogOpen(true);
  }

  async function handleSaveCurrentPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSavingSavedPlan || !savedPlansReady || editingSavedPlanId) return;
    const name = newSavedPlanName.trim();
    if (!name) {
      setSavePlanNameError("Enter a name for this event.");
      return;
    }

    const now = new Date();
    const timestamp = now.toISOString();
    const savedPlan: SavedPlan = {
      id: crypto.randomUUID(),
      name,
      plan,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    setIsSavingSavedPlan(true);
    setSavedPlansError("");
    setSavedPlansMessage("");
    try {
      if (supabase && user) {
        const { error } = await supabase.from(SAVED_PLANS_TABLE).insert({
          id: savedPlan.id,
          user_id: user.id,
          name: savedPlan.name,
          plan: savedPlan.plan,
        });
        if (error) throw new Error(error.message);
      }
      cacheSavedPlans([savedPlan, ...savedPlans]);
      setSavedPlansMessage(user ? "Plan saved to your profile." : "Plan saved on this device.");
      setIsSavePlanDialogOpen(false);
    } catch (error) {
      setSavedPlansError(`Could not save this plan: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      setIsSavingSavedPlan(false);
    }
  }

  async function handleDuplicateSavedPlan(savedPlan: SavedPlan) {
    if (isSavingSavedPlan || !savedPlansReady || editingSavedPlanId) return;
    const now = new Date().toISOString();
    const duplicate: SavedPlan = {
      id: crypto.randomUUID(),
      name: `${savedPlan.name} (copy)`.slice(0, 120),
      plan: savedPlan.plan,
      createdAt: now,
      updatedAt: now,
    };
    setIsSavingSavedPlan(true);
    setSavedPlansError("");
    setSavedPlansMessage("");
    try {
      if (supabase && user) {
        const { error } = await supabase.from(SAVED_PLANS_TABLE).insert({
          id: duplicate.id,
          user_id: user.id,
          name: duplicate.name,
          plan: duplicate.plan,
        });
        if (error) throw new Error(error.message);
      }
      cacheSavedPlans([duplicate, ...savedPlans]);
      setSavedPlansMessage(user ? "Plan duplicated in your profile." : "Plan duplicated on this device.");
    } catch (error) {
      setSavedPlansError(`Could not duplicate this plan: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      setIsSavingSavedPlan(false);
    }
  }

  function beginRenameSavedPlan(savedPlan: SavedPlan) {
    if (editingSavedPlanId || !savedPlansReady) return;
    setRenamingSavedPlanId(savedPlan.id);
    setEditingSavedPlanName(savedPlan.name);
    setSavedPlansError("");
  }

  async function handleRenameSavedPlan(savedPlan: SavedPlan) {
    if (editingSavedPlanId) return;
    const name = editingSavedPlanName.trim();
    if (!name) {
      setSavedPlansError("Enter a name for this saved plan.");
      return;
    }
    if (name.length > 120) {
      setSavedPlansError("Saved plan names must be 120 characters or fewer.");
      return;
    }

    const updatedAt = new Date().toISOString();
    const renamedPlan = { ...savedPlan, name, updatedAt };
    setIsUpdatingSavedPlan(true);
    setSavedPlansError("");
    try {
      if (supabase && user) {
        const { data, error } = await supabase
          .from(SAVED_PLANS_TABLE)
          .update({ name, updated_at: updatedAt })
          .eq("id", savedPlan.id)
          .eq("user_id", user.id)
          .select("id")
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (!data) throw new Error("That saved plan was not found in your profile.");
      }
      cacheSavedPlans(savedPlans.map((item) => item.id === savedPlan.id ? renamedPlan : item));
      setRenamingSavedPlanId(null);
      setSavedPlansMessage("Saved plan renamed.");
    } catch (error) {
      setSavedPlansError(`Could not rename this plan: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      setIsUpdatingSavedPlan(false);
    }
  }

  async function handleDeleteSavedPlan(savedPlan: SavedPlan) {
    if (editingSavedPlanId) return;
    if (!window.confirm(`Delete "${savedPlan.name}" from saved plans? This cannot be undone.`)) return;
    setIsUpdatingSavedPlan(true);
    setSavedPlansError("");
    setSavedPlansMessage("");
    try {
      if (supabase && user) {
        const { data, error } = await supabase
          .from(SAVED_PLANS_TABLE)
          .delete()
          .eq("id", savedPlan.id)
          .eq("user_id", user.id)
          .select("id")
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (!data) throw new Error("That saved plan was not found in your profile.");
      }
      cacheSavedPlans(savedPlans.filter((item) => item.id !== savedPlan.id));
      if (renamingSavedPlanId === savedPlan.id) setRenamingSavedPlanId(null);
      setSavedPlansMessage("Saved plan deleted.");
    } catch (error) {
      setSavedPlansError(`Could not delete this plan: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      setIsUpdatingSavedPlan(false);
    }
  }

  function handleEditSavedPlan(savedPlan: SavedPlan) {
    if (editingSavedPlanId || !savedPlansReady || (user && !profileReady)) return;
    setPlanBeforeSavedPlanEdit(plan);
    setEditingSavedPlanId(savedPlan.id);
    setRenamingSavedPlanId(null);
    setPlan(savedPlan.plan);
    setSavedPlansError("");
    setSavedPlansMessage(`Editing "${savedPlan.name}". Save changes to update this saved plan, or cancel to keep the original.`);
  }

  function cancelEditingSavedPlan() {
    if (!editingSavedPlanId) return;
    if (planBeforeSavedPlanEdit) setPlan(planBeforeSavedPlanEdit);
    setEditingSavedPlanId(null);
    setPlanBeforeSavedPlanEdit(null);
    setSavedPlansMessage("Edit canceled. The saved plan was not changed.");
  }

  async function handleSaveEditedPlan(savedPlan: SavedPlan) {
    if (editingSavedPlanId !== savedPlan.id || isUpdatingSavedPlan || !savedPlansReady) return;
    const updatedAt = new Date().toISOString();
    const updatedSavedPlan = { ...savedPlan, plan, updatedAt };
    setIsUpdatingSavedPlan(true);
    setSavedPlansError("");
    try {
      if (supabase && user) {
        const { data, error } = await supabase
          .from(SAVED_PLANS_TABLE)
          .update({ plan: updatedSavedPlan.plan, updated_at: updatedAt })
          .eq("id", savedPlan.id)
          .eq("user_id", user.id)
          .select("id")
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (!data) throw new Error("That saved plan was not found in your profile.");
      }
      cacheSavedPlans(savedPlans.map((item) => item.id === savedPlan.id ? updatedSavedPlan : item));
      if (planBeforeSavedPlanEdit) setPlan(planBeforeSavedPlanEdit);
      setEditingSavedPlanId(null);
      setPlanBeforeSavedPlanEdit(null);
      setSavedPlansMessage("Saved plan updated. Your current plan has been restored.");
    } catch (error) {
      setSavedPlansError(`Could not update this plan: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      setIsUpdatingSavedPlan(false);
    }
  }

  function handleOpenSavedPlan(savedPlan: SavedPlan) {
    if (editingSavedPlanId) return;
    updatePlan(savedPlan.plan);
    setSavedPlansMessage(`Opened "${savedPlan.name}".`);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a
          className="brand"
          href="#"
          aria-label="Event Budget Planner home"
          onClick={(event) => {
            event.preventDefault();
            setActivePlanner("home");
          }}
        >
          <span className="brand-mark">e.</span>
          <span>event budget planner</span>
        </a>
        <div className="topbar-right">
          <button className="planner-back-button" type="button" onClick={() => setActivePlanner("home")}>All planners</button>
          {user ? (
            <span className="save-status">
              <span className={`status-dot ${profileError ? "attention" : ""}`} />
              {profileError ? "Sync needs attention" : !profileReady ? "Loading profile..." : isSavingProfile ? "Saving to profile..." : "Saved to profile"}
            </span>
          ) : (
            <span className="save-status"><span className={`status-dot ${storageMessage ? "attention" : ""}`} />{storageMessage ? "Storage needs attention" : "Saved on this device"}</span>
          )}
          {profileMenu}
        </div>
      </header>

      <main className="page-content">
        <section className="welcome-row">
          <div>
            <p className="eyebrow">YOUR LITTLE PLANNING SPACE</p>
            <h1>Make room for <em>the good stuff.</em></h1>
            <p className="subtitle">A thoughtful budget makes every moment feel a little lighter.</p>
          </div>
          <div className="plan-badge"><span>✦</span> Your event plan</div>
        </section>

        <section className="panel saved-plans-panel">
          <div className="saved-plans-heading">
            <div>
              <h2>Saved plans</h2>
              <p>{user ? "Keep snapshots of event budgets in your profile." : "Save snapshots on this device. Sign in to sync them with your profile."}</p>
            </div>
            <button
              className="profile-submit"
              type="button"
              onClick={openSavePlanDialog}
              disabled={savedPlanActionsDisabled || isSavingSavedPlan || editingSavedPlanId !== null}
            >
              {editingSavedPlanId ? "Editing saved plan below" : "Save current plan"}
            </button>
          </div>
          {savedPlansError && <p className="saved-plans-message profile-error" role="alert">{savedPlansError}</p>}
          {savedPlansMessage && <p className="saved-plans-message" role="status">{savedPlansMessage}</p>}
          {!savedPlansReady ? (
            <p className="saved-plans-empty" role="status">Loading saved plans...</p>
          ) : savedPlans.length === 0 ? (
            <p className="saved-plans-empty">No saved plans yet. Save this plan to keep a snapshot.</p>
          ) : (
            <div className="saved-plan-list">
              {savedPlans.map((savedPlan) => (
                <article className={`saved-plan-item ${editingSavedPlanId === savedPlan.id ? "editing" : ""}`} key={savedPlan.id}>
                  <div className="saved-plan-details">
                    {renamingSavedPlanId === savedPlan.id ? (
                      <input
                        className="saved-plan-name-input"
                        type="text"
                        value={editingSavedPlanName}
                        onChange={(event) => setEditingSavedPlanName(event.target.value)}
                        maxLength={120}
                        aria-label={`Rename ${savedPlan.name}`}
                      />
                    ) : (
                      <h3>{savedPlan.name}</h3>
                    )}
                    <p>{savedPlan.plan.eventType} plan · Saved {new Date(savedPlan.createdAt).toLocaleString()}</p>
                    <p>Total budget: {formatMoney(savedPlan.plan.totalBudget, savedPlan.plan.currency)}</p>
                  </div>
                  <div className="saved-plan-actions">
                    {editingSavedPlanId === savedPlan.id ? (
                      <>
                        <button className="profile-mode-button" type="button" onClick={() => handleSaveEditedPlan(savedPlan)} disabled={isUpdatingSavedPlan || savedPlanActionsDisabled}>Save changes</button>
                        <button className="profile-mode-button" type="button" onClick={cancelEditingSavedPlan} disabled={isUpdatingSavedPlan}>Cancel edit</button>
                      </>
                    ) : editingSavedPlanId ? (
                      <span className="saved-plan-editing-note">Finish the current edit first.</span>
                    ) : (
                      <>
                        <button className="profile-mode-button" type="button" onClick={() => handleOpenSavedPlan(savedPlan)} disabled={savedPlanActionsDisabled}>Open</button>
                        <button className="profile-mode-button" type="button" onClick={() => handleDuplicateSavedPlan(savedPlan)} disabled={savedPlanActionsDisabled || isSavingSavedPlan}>Duplicate</button>
                        <button className="profile-mode-button" type="button" onClick={() => handleEditSavedPlan(savedPlan)} disabled={savedPlanActionsDisabled || renamingSavedPlanId !== null}>Edit</button>
                        {renamingSavedPlanId === savedPlan.id ? (
                          <>
                            <button className="profile-mode-button" type="button" onClick={() => handleRenameSavedPlan(savedPlan)} disabled={isUpdatingSavedPlan}>Save name</button>
                            <button className="profile-mode-button" type="button" onClick={() => setRenamingSavedPlanId(null)} disabled={isUpdatingSavedPlan}>Cancel</button>
                          </>
                        ) : (
                          <button className="profile-mode-button" type="button" onClick={() => beginRenameSavedPlan(savedPlan)} disabled={isUpdatingSavedPlan || renamingSavedPlanId !== null}>Rename</button>
                        )}
                        <button className="saved-plan-delete" type="button" onClick={() => handleDeleteSavedPlan(savedPlan)} disabled={savedPlanActionsDisabled || isUpdatingSavedPlan || renamingSavedPlanId !== null}>Delete</button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <div className="workspace-grid">
          <section className="planner-column">
            <section className="panel event-panel">
              <div className="section-heading">
                <div className="step-number">01</div>
                <div>
                  <h2>What are we celebrating?</h2>
                  <p>Choose the kind of gathering you have in mind.</p>
                </div>
              </div>
              <div className="event-grid">
                {eventTypes.map((event) => (
                  <button
                    className={`event-option ${plan.eventType === event.name ? "active" : ""}`}
                    key={event.name}
                    onClick={() => updatePlan({ eventType: event.name })}
                    aria-pressed={plan.eventType === event.name}
                  >
                    <span className={`event-icon icon-${event.name.toLowerCase()}`}>{event.icon}</span>
                    <span className="event-copy"><strong>{event.name}</strong><small>{event.note}</small></span>
                    <span className="event-check" aria-hidden="true">{plan.eventType === event.name ? "✓" : ""}</span>
                  </button>
                ))}
              </div>
            </section>

            <section className="panel budget-panel">
              <div className="section-heading">
                <div className="step-number">02</div>
                <div>
                  <h2>Set your overall budget</h2>
                  <p>Start with a number that feels comfortable.</p>
                </div>
              </div>
              <div className="budget-input-row">
                <label className="currency-select">
                  <span className="sr-only">Currency</span>
                  <select
                    value={plan.currency}
                    onChange={(event) => updatePlan({ currency: event.target.value as CurrencyCode })}
                  >
                    <option value="INR">INR ₹</option>
                    <option value="USD">USD $</option>
                    <option value="GBP">GBP £</option>
                  </select>
                </label>
                <label className="amount-field">
                  <span className="sr-only">Overall budget amount</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="Enter your total budget"
                    value={plan.totalBudget ? formatAmountInput(plan.totalBudget) : ""}
                    onChange={(event) => handleTotalBudgetChange(event.currentTarget)}
                  />
                </label>
                <span className="budget-hint">You can adjust this anytime</span>
              </div>
            </section>

            <section className="panel categories-panel">
              <div className="section-heading categories-heading">
                <div className="step-number">03</div>
                <div>
                  <h2>Choose what matters to you</h2>
                  <p>Tap a category to add it to your plan. Pick as many as you need.</p>
                </div>
                <button className="reset-plan-button" type="button" onClick={startFreshPlan}>Start fresh</button>
              </div>
              <div className="category-grid">
                {categories.map((category) => {
                  const isSelected = selectedCategories.includes(category.id);
                  return (
                    <article
                      className={`category-card ${isSelected ? "selected" : ""}`}
                      key={category.id}
                    >
                      {category.isCustom ? (
                        <div className="custom-category-toggle">
                          <span className={`category-icon ${category.color}`}>{category.icon}</span>
                          <input
                            className="category-name category-name-input"
                            type="text"
                            value={category.name}
                            placeholder="Name your category"
                            onChange={(event) => renameCustomCategory(category.id, event.target.value)}
                            aria-label={`Name for ${category.name || "custom category"}`}
                          />
                          <button
                            className={`category-check category-check-button ${isSelected ? "checked" : ""}`}
                            onClick={() => toggleCategory(category.id)}
                            aria-pressed={isSelected}
                            aria-label={`${isSelected ? "Remove" : "Add"} ${category.name || "custom category"}`}
                          >
                            {isSelected ? "✓" : "+"}
                          </button>
                        </div>
                      ) : (
                        <button
                          className="category-toggle"
                          onClick={() => toggleCategory(category.id)}
                          aria-pressed={isSelected}
                          aria-label={`${isSelected ? "Remove" : "Add"} ${category.name}`}
                        >
                          <span className={`category-icon ${category.color}`}>{category.icon}</span>
                          <span className="category-name">{category.name}</span>
                          <span className={`category-check ${isSelected ? "checked" : ""}`}>{isSelected ? "✓" : "+"}</span>
                        </button>
                      )}
                      {isSelected && (
                        <div className="allocation-input">
                          <span>{plan.currency === "INR" ? "₹" : plan.currency === "USD" ? "$" : "£"}</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            placeholder="Add planned amount"
                            value={plan.allocations[category.id] ? formatAmountInput(plan.allocations[category.id]) : ""}
                            onChange={(event) => handleAllocationChange(category.id, event.currentTarget)}
                            aria-label={`${category.name} planned budget`}
                          />
                          <button
                            className="reset-amount-button"
                            type="button"
                            onClick={() => updateAllocation(category.id, "")}
                            aria-label={`Reset ${category.name} planned amount`}
                            title="Clear this amount"
                            disabled={!plan.allocations[category.id]}
                          >
                            ↻
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
                <button className="add-category-card" onClick={addCustomCategory}>
                  <span className="category-icon slate">+</span>
                  <span>Add custom category</span>
                </button>
              </div>
              <div className="category-footnote"><span>✦</span> You can always add, remove, or change these later.</div>
            </section>
          </section>

          <aside className="insights-column">
            <section className={`summary-card ${remaining < 0 ? "over-budget" : ""}`}>
              <div className="summary-topline">
                <span>YOUR BUDGET AT A GLANCE</span>
                <span className="sparkle">✳</span>
              </div>
              <h2>It’s coming<br />together.</h2>
              <p className="summary-description">A little clarity goes a long way.</p>
              <div className="summary-divider" />
              <div className="total-row">
                <span>Total budget</span>
                <strong>{formatMoney(plan.totalBudget, plan.currency)}</strong>
              </div>
              <div className="total-row">
                <span>Planned so far</span>
                <strong>{formatMoney(selectedTotal, plan.currency)}</strong>
              </div>
              <div className={`remaining-row ${remaining < 0 ? "over-budget" : ""}`}>
                <span>{remaining < 0 ? "Over your budget" : "Still to plan"}</span>
                <strong>{formatMoney(Math.abs(remaining), plan.currency)}</strong>
              </div>
              <div className="export-actions">
                <button className="export-button" type="button" onClick={() => window.print()}>Save as PDF</button>
                <a className="export-button" href={emailShareUrl}>Share by email</a>
              </div>
            </section>

            <section className="panel chart-panel">
              <div className="chart-heading">
                <div><h2>Budget breakdown</h2><p>Your plan, in perspective.</p></div>
                <span className="chart-menu" aria-hidden="true">···</span>
              </div>
              <div className="donut-wrap">
                <div className="donut" style={{ background: chartBackground }}>
                  <div className="donut-center">
                    <strong>{plan.totalBudget > 0 ? `${Math.round(utilization)}%` : "—"}</strong>
                    <span>allocated</span>
                  </div>
                </div>
              </div>
              {selectedCategories.length > 0 ? (
                <div className="legend">
                  {selectedCategories.map((id, index) => {
                    const category = categories.find((item) => item.id === id);
                    if (!category) return null;
                    return (
                      <div className="legend-row" key={id}>
                        <span className="legend-label"><i style={{ backgroundColor: chartColors[index % chartColors.length] }} />{category.name}</span>
                        <strong>{formatMoney(plan.allocations[id] ?? 0, plan.currency)}</strong>
                      </div>
                    );
                  })}
                  {remaining > 0 && (
                    <div className="legend-row">
                      <span className="legend-label"><i className="legend-remaining" />Still to plan</span>
                      <strong>{formatMoney(remaining, plan.currency)}</strong>
                    </div>
                  )}
                  {remaining < 0 && (
                    <p className="over-budget-note">Your planned categories are {formatMoney(Math.abs(remaining), plan.currency)} over the overall budget.</p>
                  )}
                </div>
              ) : (
                <div className="empty-chart">
                  <span>✳</span>
                  <p>Choose a category and add an amount to see your breakdown.</p>
                </div>
              )}
              {selectedCategories.length > 0 && selectedTotal === 0 && (
                <p className="chart-nudge">Add amounts to your categories to bring your chart to life.</p>
              )}
              {selectedTotal > 0 && plan.totalBudget === 0 && (
                <p className="chart-nudge">Set an overall budget to see how much of it is allocated.</p>
              )}
            </section>

            <div className="gentle-note"><span>✿</span><p><strong>A gentle reminder</strong><br />A budget is a guide, not a rulebook. Make it yours.</p></div>
          </aside>
        </div>
        {storageMessage && <p className="storage-warning" role="status">{storageMessage}</p>}
      </main>
      <footer className="page-footer"><span>Made for moments that matter</span><span>✦</span><span>Event Budget Planner</span></footer>
      <HelpChatbot />
      {isSavePlanDialogOpen && (
        <div className="save-plan-backdrop">
          <form
            className="save-plan-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="save-plan-title"
            onSubmit={handleSaveCurrentPlan}
          >
            <h2 id="save-plan-title">Name this event</h2>
            <p>Choose a name so you can find this budget plan later.</p>
            <label className="auth-field">
              <span>Event name</span>
              <input
                type="text"
                value={newSavedPlanName}
                onChange={(event) => {
                  setNewSavedPlanName(event.target.value);
                  setSavePlanNameError("");
                }}
                maxLength={120}
                autoFocus
                required
              />
            </label>
            {savePlanNameError && <p className="profile-message profile-error" role="alert">{savePlanNameError}</p>}
            <div className="save-plan-dialog-actions">
              <button
                className="profile-mode-button"
                type="button"
                onClick={() => setIsSavePlanDialogOpen(false)}
                disabled={isSavingSavedPlan}
              >
                Cancel
              </button>
              <button className="profile-submit" type="submit" disabled={isSavingSavedPlan}>
                {isSavingSavedPlan ? "Saving..." : "Save plan"}
              </button>
            </div>
          </form>
        </div>
      )}
      <section className="print-report" aria-label="Printable event budget plan">
        <header className="print-report-header">
          <p>EVENT BUDGET PLANNER</p>
          <h1>{plan.eventType} budget plan</h1>
          <span>Currency: {plan.currency}</span>
        </header>
        <div className="print-summary">
          <article><span>Total budget</span><strong>{formatMoney(plan.totalBudget, plan.currency)}</strong></article>
          <article><span>Planned total</span><strong>{formatMoney(selectedTotal, plan.currency)}</strong></article>
          <article><span>{remaining < 0 ? "Over budget" : "Remaining"}</span><strong>{formatMoney(Math.abs(remaining), plan.currency)}</strong></article>
        </div>
        <h2>Category estimates</h2>
        {selectedCategoryDetails.length > 0 ? (
          <table className="print-category-table">
            <thead><tr><th>Category</th><th>Planned amount</th></tr></thead>
            <tbody>
              {selectedCategoryDetails.map((category) => (
                <tr key={category.id}>
                  <td>{category.name}</td>
                  <td>{formatMoney(plan.allocations[category.id] ?? 0, plan.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No categories have been selected for this plan.</p>
        )}
      </section>
    </div>
  );
}

export default App;

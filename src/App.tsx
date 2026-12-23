import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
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

const STORAGE_KEY = "gatherwell.event-budget-plan";
const PROFILE_TABLE = "user_budget_plans";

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
  const [plan, setPlan] = useState<Plan>(initialState.plan);
  const [storageMessage, setStorageMessage] = useState(initialState.message);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!profileStorageConfigured);
  const [profileReady, setProfileReady] = useState(!profileStorageConfigured);
  const [authMode, setAuthMode] = useState<"signIn" | "signUp">("signIn");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [isAuthBusy, setIsAuthBusy] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const signedInBefore = useRef(false);
  const activeProfileUserId = useRef<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const nextUser = session?.user ?? null;
      const nextUserId = nextUser?.id ?? null;
      if (nextUserId !== activeProfileUserId.current) {
        activeProfileUserId.current = nextUserId;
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
  }, [plan, profileError, profileReady, user?.id]);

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
    const amount = value === "" ? 0 : Math.max(0, Number(value));
    updatePlan({ allocations: { ...plan.allocations, [categoryId]: Number.isFinite(amount) ? amount : 0 } });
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
    setIsAuthBusy(true);
    setAuthMessage("");
    setProfileError("");
    try {
      const { data, error } = authMode === "signIn"
        ? await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword })
        : await supabase.auth.signUp({ email: authEmail, password: authPassword });
      if (error) {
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

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Event Budget Planner home">
          <span className="brand-mark">e.</span>
          <span>event budget planner</span>
        </a>
        <div className="topbar-right">
          {user ? (
            <>
              <span className="account-email" title={user.email ?? "Signed in"}>{user.email ?? "Signed in"}</span>
              <span className="save-status">
                <span className={`status-dot ${profileError ? "attention" : ""}`} />
                {profileError ? "Sync needs attention" : !profileReady ? "Loading profile..." : isSavingProfile ? "Saving to profile..." : "Saved to profile"}
              </span>
              <button className="sign-out-button" type="button" onClick={handleSignOut} disabled={isAuthBusy}>Sign out</button>
            </>
          ) : (
            <>
              <span className="save-status"><span className={`status-dot ${storageMessage ? "attention" : ""}`} />{storageMessage ? "Storage needs attention" : "Saved on this device"}</span>
              <span className="avatar" aria-hidden="true">E</span>
            </>
          )}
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

        {!profileStorageConfigured && (
          <section className="profile-panel profile-setup">
            <h2>Save plans to your profile</h2>
            <p>Cloud profiles are not configured yet. Add your Supabase project URL and publishable key to <code>.env.local</code>, then apply the included database migration.</p>
          </section>
        )}
        {profileStorageConfigured && !authReady && (
          <p className="profile-message" role="status">Checking your profile session...</p>
        )}
        {profileStorageConfigured && authReady && !user && (
          <form className="profile-panel" onSubmit={handleAuthSubmit}>
            <div className="profile-copy">
              <h2>{authMode === "signIn" ? "Sign in to your profile" : "Create your profile"}</h2>
              <p>Your budget plan will be available when you sign in on another device.</p>
            </div>
            <div className="profile-fields">
              <label className="auth-field">
                <span>Email</span>
                <input type="email" autoComplete="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} required />
              </label>
              <label className="auth-field">
                <span>Password</span>
                <input type="password" autoComplete={authMode === "signUp" ? "new-password" : "current-password"} value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} required />
              </label>
              <div className="auth-actions">
                <button className="profile-submit" type="submit" disabled={isAuthBusy}>
                  {isAuthBusy ? "Please wait..." : authMode === "signIn" ? "Sign in" : "Create account"}
                </button>
                <button
                  className="profile-mode-button"
                  type="button"
                  onClick={() => {
                    setAuthMode(authMode === "signIn" ? "signUp" : "signIn");
                    setAuthMessage("");
                  }}
                  disabled={isAuthBusy}
                >
                  {authMode === "signIn" ? "Create an account" : "I already have an account"}
                </button>
              </div>
            </div>
            {authMessage && <p className="profile-message" role="status">{authMessage}</p>}
          </form>
        )}
        {profileStorageConfigured && user && (
          <section className="profile-panel profile-connected">
            <strong>Profile connected</strong>
            <span>{profileError ? "Profile sync needs attention; changes are saved on this device until it is resolved." : profileReady ? "Your plan is saved to your account and will sync across devices." : "Loading your saved plan..."}</span>
            {profileError && <p className="profile-message profile-error" role="alert">{profileError}</p>}
            {storageMessage && <p className="profile-message profile-error" role="alert">{storageMessage}</p>}
            {authMessage && <p className="profile-message" role="status">{authMessage}</p>}
          </section>
        )}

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
                    type="number"
                    min="0"
                    step="1000"
                    placeholder="Enter your total budget"
                    value={plan.totalBudget || ""}
                    onChange={(event) => updatePlan({ totalBudget: Math.max(0, Number(event.target.value) || 0) })}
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
                            type="number"
                            min="0"
                            step="500"
                            placeholder="Add planned amount"
                            value={plan.allocations[category.id] || ""}
                            onChange={(event) => updateAllocation(category.id, event.target.value)}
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

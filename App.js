import React, {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  View,
  Image,
  Text,
  Pressable as NativePressable,
  AccessibilityInfo,
  Animated,
  Easing,
  ScrollView,
  Modal,
  TextInput,
  Alert,
  StatusBar,
  SafeAreaView,
  Keyboard,
  KeyboardAvoidingView,
  StyleSheet,
  AppState,
  Platform,
  Appearance,
  FlatList,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurTargetView, BlurView } from "expo-blur";
import { SafeAreaProvider, SafeAreaView as InsetsSafeAreaView, initialWindowMetrics } from "react-native-safe-area-context";
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import Storage from "@react-native-async-storage/async-storage";
import config from "./app.json";
import { randomUUID } from "expo-crypto";
import { cloud } from "./supabase-client";
import { supabaseWorkspace, syncOnce } from "./sync-once";
import { mergeSnapshots } from "./reconcile";
const workspace = supabaseWorkspace(cloud);
const syncPayload = ({ rows, accounts, code, defaultAccountId, statsRange, hideAccountBalances }) =>
  JSON.parse(JSON.stringify({ rows, accounts, code, defaultAccountId, statsRange, hideAccountBalances }));
const syncPrompts = {
  "confirm-first-upload": "Tap Enable sync to put a copy of your records in Budgy Cloud.",
  "workspace-missing": "Your cloud copy is missing. This device’s records are safe; automatic sync is paused.",
  "both-devices-have-data": "Both this device and the cloud have records. Nothing was overwritten. Sync is paused to protect your records.",
  "server-history-changed": "The cloud copy was rolled back. This device’s records are safe; automatic sync is paused.",
  "conflicting-edits": "The same records changed on both devices. Nothing was overwritten. Sync is paused to protect your records.",
};

const mint = require("./theme.json").accent,
  muted = "#b9b9bf",
  key = "budgy.v1";
const categories = [
  "Food",
  "Travel",
  "Shopping",
  "Bills",
  "Fun",
  "Health",
  "Other",
];
const incomeCategories = ["Salary", "Freelance", "Gift", "Interest", "Other"];
const isIncome = (row) => row?.kind === "income";
const colors = [
  "#ffb387",
  "#87caff",
  "#d5aaff",
  mint,
  "#ff93bf",
  "#fcdf87",
  "#ccd3ea",
];
const codes = [
  "USD",
  "EUR",
  "GBP",
  "INR",
  "AUD",
  "CAD",
  "PHP",
  "ZAR",
  "MYR",
  "SGD",
  "AED",
  "NZD",
];
function shift(date, n) {
  const d = new Date(date);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d;
}
function stamp(d) {
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join("-");
}
function parseAmount(value) {
  const clean = value.trim().replace(",", ".");
  if (!/^\d{1,9}(\.\d{0,2})?$/.test(clean)) return 0;
  return Math.round(Number(clean) * 100);
}
const tabs = ["Home", "Stats", "Search", "Accounts"];
const dockBottom = 6,
  homeActionGap = 14,
  homeActionHeight = 56;
const dockBorder = 1,
  dockPadding = 5,
  dockGap = 3,
  dockInset = dockBorder + dockPadding;

function TabIcon({ name, color }) {
  return (
    <View
      style={s.tabIcon}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {name === "Home" ? (
        <>
          <View style={[s.homeRoof, { borderColor: color }]} />
          <View style={[s.homeWalls, { borderColor: color }]} />
          <View style={[s.homeDoor, { backgroundColor: color }]} />
        </>
      ) : name === "Stats" ? (
        <View style={s.chartIcon}>
          {[8, 13, 19].map((height) => (
            <View
              key={height}
              style={[s.chartBar, { height, backgroundColor: color }]}
            />
          ))}
        </View>
      ) : name === "Search" ? (
        <>
          <View style={[s.searchRing, { borderColor: color }]} />
          <View style={[s.searchHandle, { backgroundColor: color }]} />
        </>
      ) : (
        <>
          <View style={[s.cardIcon, { borderColor: color }]} />
          <View style={[s.cardStripe, { backgroundColor: color }]} />
          <View style={[s.cardChip, { backgroundColor: color }]} />
        </>
      )}
    </View>
  );
}

const cash = "Cash",
  bank = "Bank",
  credit = "Credit Card";
function matchesEntry(row, query, account) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const details = [
    isIncome(row) ? "income" : "expense",
    row.note,
    row.category,
    row.day,
    (row.amount / 100).toFixed(2),
    account?.name,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return words.every((word) => details.includes(word));
}
function total(rows) {
  return rows.reduce((s, r) => s + r.amount, 0);
}
function Label({ children, size = 16, color = "white", style, numberOfLines }) {
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[{ fontSize: size, color, fontWeight: "600" }, style]}
    >
      {children}
    </Text>
  );
}
const nativeGlass = isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
function GlassSurface({ radius, active = false, native = true }) {
  const style = [s.surfaceFill, { borderRadius: radius }];
  return (
    <View
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[style, s.surfaceClip]}
    >
      {nativeGlass && native ? (
        <GlassView
          colorScheme="dark"
          glassEffectStyle="regular"
          tintColor={active ? "#4a4a4e8a" : "#28282ba1"}
          style={style}
        />
      ) : (
        <LinearGradient
          colors={
            active
              ? ["#4a4a4e", "#333336", "#262629"]
              : ["#38383ded", "#2b2b2eeb", "#1c1c1fed"]
          }
          locations={[0, 0.5, 1]}
          style={style}
        />
      )}
      <LinearGradient
        colors={[active ? "#d9ed7a2b" : "#f8f8ff1a", "#ffffff00", "#00000028"]}
        style={style}
      />
      <View style={[style, s.specular, active && s.activeSpecular]} />
    </View>
  );
}
function FrostedTabSurface({ target }) {
  const [reduceTransparency, setReduceTransparency] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    let mounted = true;
    const subscription = AccessibilityInfo.addEventListener(
      "reduceTransparencyChanged", setReduceTransparency,
    );
    AccessibilityInfo.isReduceTransparencyEnabled()
      .then((enabled) => { if (mounted) setReduceTransparency(enabled); })
      .catch(() => {});
    return () => { mounted = false; subscription.remove(); };
  }, []);

  const android = Platform.OS === "android";
  const canBlur = !android || Platform.Version >= 31;
  const glass = Platform.OS === "ios" && nativeGlass && !reduceTransparency;
  const surface = [s.surfaceFill, s.dockFrost];
  const decorative = {
    pointerEvents: "none",
    accessible: false,
    accessibilityElementsHidden: true,
    importantForAccessibility: "no-hide-descendants",
  };
  if (glass) {
    return (
      <GlassView
        {...decorative}
        testID="tab-bar-native-glass"
        colorScheme="dark"
        glassEffectStyle="clear"
        style={surface}
      />
    );
  }
  return (
    <View {...decorative} style={[surface, s.surfaceClip]}>
      {canBlur && !reduceTransparency ? (
        <BlurView
          testID="tab-bar-blur"
          tint={android || Platform.OS === "web" ? "dark" : "systemThinMaterialDark"}
          intensity={android ? 32 : Platform.OS === "web" ? 20 : 34}
          {...(android ? { blurTarget: target, blurMethod: "dimezisBlurViewSdk31Plus", blurReductionFactor: 3 } : {})}
          style={s.surfaceFill}
        />
      ) : (
        <View style={[s.surfaceFill, s.dockFrostFallback]} />
      )}
      <LinearGradient
        colors={["#f8f9ff2d", "#ffffff04", "#10101636"]}
        locations={[0, 0.37, 1]}
        style={s.surfaceFill}
      />
    </View>
  );
}
const MotionContext = createContext(false);
const AnimatedPressable = Animated.createAnimatedComponent(NativePressable);

function useMotionAllowed() {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    let active = true;
    let receivedEvent = false;
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (reduce) => {
        receivedEvent = true;
        if (active) setAllowed(!reduce);
      },
    );
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (active && !receivedEvent) setAllowed(!reduce);
      })
      .catch(() => {});
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  return allowed;
}

function animate(value, toValue, duration, easing = Easing.out(Easing.cubic)) {
  const animation = Animated.timing(value, {
    toValue,
    duration,
    easing,
    useNativeDriver: Platform.OS !== "web",
    isInteraction: false,
  });
  animation.start();
  return animation;
}

function Pressable({ style, onPressIn, onPressOut, ...props }) {
  const motion = useContext(MotionContext);
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!motion) scale.setValue(1);
    return () => scale.stopAnimation();
  }, [motion, scale]);
  return (
    <AnimatedPressable
      {...props}
      style={[style, { transform: [{ scale }] }]}
      onPressIn={(event) => {
        if (motion) animate(scale, 0.955, 90);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        if (motion) animate(scale, 1, 205, Easing.out(Easing.back(1.35)));
        onPressOut?.(event);
      }}
    />
  );
}

function TabItem({ name, selected, measured, onSelect, labelColor }) {
  const motion = useContext(MotionContext);
  const [jiggle] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!motion) jiggle.setValue(1);
    return () => jiggle.stopAnimation();
  }, [jiggle, motion]);

  const color = selected ? "#ffffff" : "#f1f1f4";
  const iconMotion = motion
    ? {
        transform: [
          {
            rotate: jiggle.interpolate({
              inputRange: [0, 0.16, 0.35, 0.54, 0.72, 0.88, 1],
              outputRange: ["0deg", "-14deg", "11deg", "-7deg", "4deg", "-2deg", "0deg"],
            }),
          },
          {
            translateY: jiggle.interpolate({
              inputRange: [0, 0.24, 0.55, 1],
              outputRange: [0, -3, 0.5, 0],
            }),
          },
          {
            scale: jiggle.interpolate({
              inputRange: [0, 0.22, 0.58, 1],
              outputRange: [1, 1.14, 0.99, 1],
            }),
          },
        ],
      }
    : null;

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={name}
      accessibilityState={{ selected }}
      onPress={() => {
        if (motion) {
          jiggle.stopAnimation();
          jiggle.setValue(0);
          animate(jiggle, 1, 385, Easing.linear);
        }
        onSelect(name);
      }}
      style={[s.tab, !measured && selected && s.selectedTab]}
    >
      <Animated.View
        testID={`tab-icon-${name}`}
        pointerEvents="none"
        style={[s.tabIconPlate, iconMotion]}
      >
        <TabIcon name={name} color={color} />
      </Animated.View>
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.25}
        style={[s.tabLabel, { color: selected ? mint : (labelColor ?? "#d0d0d6") }]}
      >
        {name}
      </Text>
    </Pressable>
  );
}

function Button({ title, onPress, active = false, label, style, disabled = false, textColor }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label || title}
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[s.button, style, disabled && s.disabled]}
    >
      <GlassSurface radius={26} active={active} />
      <Label color={textColor ?? (active ? mint : "#f5f5f7")}>{title}</Label>
    </Pressable>
  );
}
function Card({ children, style }) {
  return <View style={[s.cardSurface, s.cardContent, style]}>{children}</View>;
}
function AppSafeArea({ children }) {
  if (Platform.OS !== "android") {
    return <SafeAreaView style={s.body}>{children}</SafeAreaView>;
  }
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics} style={s.body}>
      <InsetsSafeAreaView edges={["top", "left", "right"]} style={s.body}>
        {children}
      </InsetsSafeAreaView>
    </SafeAreaProvider>
  );
}
export default function App() {
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const tablet = Platform.OS === "android" && windowWidth >= 600;
  const twoPane = tablet && windowWidth >= 760 && fontScale <= 1.3;
  const accountCardWidth = twoPane
    ? (Math.min(windowWidth, 1120) - 2 * 28 - 20) / 2
    : undefined;
  const [data, setData] = useState(null),
    [today, setToday] = useState(new Date()),
    [date, setDate] = useState(null);
  const [draft, edit] = useState(null),
    [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("Home"),
    [query, setQuery] = useState(""),
    [range, setRange] = useState(30);
  const motion = useMotionAllowed();
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncEmail, setSyncEmail] = useState("");
  const [syncPassword, setSyncPassword] = useState("");
  const [cloudMessage, setCloudMessage] = useState("");
  const [cloudWorking, setCloudWorking] = useState(false);
  const [syncReview, setSyncReview] = useState(null);
  const [syncConsent, setSyncConsent] = useState(false);
  const dataRef = useRef(null);
  const draftRef = useRef(null);
  const ownerRef = useRef(null);
  const workingRef = useRef(false);
  const diskLock = useRef(false);
  dataRef.current = data;
  draftRef.current = draft;
  ownerRef.current = session?.user?.id ?? null;
  const dockBackdrop = useRef(null);
  const [dock, setDock] = useState({ width: 0, height: 66 });
  const [progress] = useState(() => new Animated.Value(1));
  const [indicator] = useState(() => new Animated.Value(0));
  const previousTab = useRef(tab);
  const previousMenu = useRef("Overview");
  const homeScroll = useRef(null);
  const [homeMenu, setHomeMenu] = useState("Overview");
  function switchTab(next) {
    if (next === tab) return;
    Keyboard.dismiss();
    if (next === "Home") setHomeMenu("Overview");
    setTab(next);
  }
  const activeIndex = tabs.indexOf(tab);
  const dockClearance = dock.height + dockBottom;
  const cellWidth =
    (dock.width - 2 * dockInset - (tabs.length - 1) * dockGap) / tabs.length;
  const measured = cellWidth > 0;
  const screenStyle = motion
    ? {
        opacity: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0.74, 1],
        }),
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [9, 0],
            }),
          },
        ],
      }
    : null;

  useLayoutEffect(() => {
    const tabChanged = previousTab.current !== tab;
    const menuChanged = tab === "Home" && previousMenu.current !== homeMenu;
    previousTab.current = tab;
    previousMenu.current = homeMenu;
    if (!motion) {
      indicator.setValue(activeIndex);
      progress.setValue(1);
      return;
    }
    if (tabChanged || menuChanged) {
      progress.stopAnimation();
      progress.setValue(0);
      animate(progress, 1, 285, Easing.bezier(0.22, 0.74, 0.22, 1));
    }
    if (tabChanged) {
      Animated.spring(indicator, {
        toValue: activeIndex,
        stiffness: 225,
        damping: 24,
        mass: 0.85,
        overshootClamping: true,
        useNativeDriver: Platform.OS !== "web",
        isInteraction: false,
      }).start();
    }
  }, [activeIndex, homeMenu, indicator, motion, progress, tab]);
  useEffect(
    () => () => {
      progress.stopAnimation();
      indicator.stopAnimation();
    },
    [indicator, progress],
  );

  useEffect(() => {
    const { data: { subscription } } = cloud.auth.onAuthStateChange((event, next) => {
      ownerRef.current = next?.user?.id ?? null;
      setSession(next);
      if (event === "INITIAL_SESSION") setAuthReady(true);
    });
    const handler = AppState.addEventListener("change", (state) => {
      if (state === "active") cloud.auth.startAutoRefresh();
      else cloud.auth.stopAutoRefresh();
    });
    if (AppState.currentState === "active") cloud.auth.startAutoRefresh();
    return () => {
      cloud.auth.stopAutoRefresh();
      subscription.unsubscribe();
      handler.remove();
    };
  }, []);

  async function exchange(allowFirstUpload = false) {
    const saved = dataRef.current, owner = ownerRef.current;
    if (!saved || !owner || workingRef.current || diskLock.current) return;
    if (saved.sync?.owner && saved.sync.owner !== owner) {
      setCloudMessage("The records on this device are already linked to another Budgy account.");
      return;
    }
    if (!saved.sync?.enabled && !allowFirstUpload) return;
    if (draftRef.current && !draftRef.current.settings && !draftRef.current.sync) return;
    workingRef.current = true;
    setCloudWorking(true);
    try {
      const result = await syncOnce(workspace, syncPayload(saved), saved.sync?.checkpoint,
        { initialUploadAllowed: allowFirstUpload });
      if (ownerRef.current !== owner) return;
      if (result.status === "review") {
        setSyncReview(result.reason);
        setCloudMessage(syncPrompts[result.reason]);
        return;
      }
      if (result.status !== "synced") {
        setCloudMessage("Could not sync yet. Changes are still saved on this device.");
        return;
      }
      if (diskLock.current) return;
      diskLock.current = true;
      try {
        const current = dataRef.current;
        // Merge edits saved while the network request was in flight. Do not
        // interpret newly downloaded records as deletions on the next sync.
        const duringRequest = current === saved ? null :
          mergeSnapshots(syncPayload(saved), syncPayload(current), result.value.snapshot);
        if (duringRequest?.conflicts.length) {
          setSyncReview("conflicting-edits");
          setCloudMessage(syncPrompts["conflicting-edits"]);
          return;
        }
        const merged = duringRequest?.snapshot ?? result.value.snapshot;
        if (!codes.includes(merged.code)) throw Error("Unsupported currency");
        const next = { ...merged, sync: { owner, enabled: true, checkpoint: {
          revision: result.value.revision, base: result.value.snapshot,
        } } };
        await Storage.setItem(key, JSON.stringify(next));
        dataRef.current = next;
        setData(next);
        if (current === saved) setRange(next.statsRange === 7 ? 7 : 30);
        setSyncReview(null);
        setCloudMessage("Synced just now");
      } finally {
        diskLock.current = false;
      }
    } catch {
      setCloudMessage("Could not apply the cloud copy. This device’s records are safe.");
    } finally {
      workingRef.current = false;
      setCloudWorking(false);
    }
  }

  useEffect(() => {
    if (!data?.sync?.enabled || !session?.user || syncReview) return;
    const refresh = () => {
      if (AppState.currentState === "active" || Platform.OS === "web") exchange();
    };
    const timer = setInterval(refresh, 45000);
    const listener = AppState.addEventListener("change", state => { if (state === "active") refresh(); });
    refresh();
    return () => { clearInterval(timer); listener.remove(); };
  }, [data?.sync?.enabled, session?.user?.id, syncReview]);

  async function cloudAuth(createAccount) {
    if (workingRef.current) return;
    const email = syncEmail.trim().toLowerCase();
    if (!email || !syncPassword) {
      setCloudMessage("Enter your email and password in the fields below, then try again.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setCloudMessage("Enter a valid email address.");
      return;
    }
    if (createAccount && syncPassword.length < 8) {
      setCloudMessage("Use at least 8 characters for your new Budgy password.");
      return;
    }
    workingRef.current = true;
    setCloudWorking(true);
    try {
      setCloudMessage(createAccount ? "Creating your account…" : "Signing in…");
      const credentials = { email, password: syncPassword };
      const result = createAccount ? await cloud.auth.signUp(credentials) :
        await cloud.auth.signInWithPassword(credentials);
      if (result.error) {
        const code = result.error.code;
        setCloudMessage(
          code === "email_address_not_authorized"
            ? "Verification email is limited to addresses registered with this Budgy workspace."
            : code === "over_email_send_rate_limit" || code === "over_request_rate_limit"
              ? "Too many attempts. Wait a little before trying again."
              : code === "email_not_confirmed"
                ? "Open your Budgy verification email, then return and tap Sign in."
                : code === "weak_password"
                  ? "Choose a stronger password and try again."
                  : createAccount
                    ? "Could not create the account. If you already signed up, verify your email and tap Sign in."
                    : "Sign-in failed. Check your email and password, then try again."
        );
      } else {
        setSyncPassword("");
        setSyncReview(null);
        setCloudMessage(result.data.session ? "Signed in. Enable sync when you’re ready."
          : "Verify your email, then return here and sign in.");
      }
    } catch {
      setCloudMessage("No connection. Try again when you’re online.");
    } finally {
      workingRef.current = false;
      setCloudWorking(false);
    }
  }

  async function signOutCloud() {
    if (workingRef.current || diskLock.current) return;
    workingRef.current = true;
    setCloudWorking(true);
    try {
      const local = dataRef.current;
      if (local?.sync?.enabled) {
        await commit({ ...local, sync: { ...local.sync, enabled: false } }, false);
        if (dataRef.current.sync?.enabled) throw Error("Sync not disabled");
      }
      const { error } = await cloud.auth.signOut({ scope: "local" });
      if (error) throw error;
      setSyncPassword("");
      setSyncReview(null);
      setCloudMessage("Signed out. Your records are still on this device.");
    } catch {
      setCloudMessage("Could not finish signing out. Please try again.");
    } finally {
      workingRef.current = false;
      setCloudWorking(false);
    }
  }

  async function load() {
    try {
      const raw = await Storage.getItem(key);
      const saved = raw ? JSON.parse(raw) : { rows: [], code: "USD" };
      if (!Array.isArray(saved.rows) || !codes.includes(saved.code))
        throw Error();
      setRange(saved.statsRange === 7 ? 7 : 30);
      setData({
        ...saved,
        accounts: Array.isArray(saved.accounts) ? saved.accounts : [],
      });
    } catch {
      Alert.alert(
        "Could not open expenses",
        "Your saved data has been left untouched.",
        [{ text: "Retry", onPress: load }],
      );
    }
  }
  useEffect(() => {
    if (Platform.OS !== "web") Appearance.setColorScheme("dark");
    load();
    const refresh = () => setToday(new Date());
    const timer = setInterval(refresh, 30000),
      sub = AppState.addEventListener("change", refresh);
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  async function commit(next, close = true, resume = null) {
    if (diskLock.current || busy) return;
    diskLock.current = true;
    setBusy(true);
    try {
      await Storage.setItem(key, JSON.stringify(next));
      dataRef.current = next;
      setData(next);
      if (close) edit(resume);
    } catch {
      Alert.alert("Could not save", "Please try again.");
    } finally {
      diskLock.current = false;
      setBusy(false);
    }
  }
  if (!data) return <View style={s.page} />;
  const { rows, code, accounts } = data,
    day = date || today,
    current = stamp(day) === stamp(today);
  const money = (n) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
    }).format(n / 100);
  const expenses = rows.filter((r) => !isIncome(r));
  const income = rows.filter(isIncome);
  const items = (d) => expenses.filter((r) => r.day === stamp(d));
  const list = items(day);
  const incomeList = income.filter((r) => r.day === stamp(day));
  const incomeDraft = isIncome(draft);
  const eligibleAccounts = incomeDraft ? accounts.filter((a) => a.type !== credit) : accounts;
  const entryLabel = incomeDraft ? "income" : "expense";
  const selectedAccount = eligibleAccounts.find((a) => a.id === draft?.accountId);
  const canSaveEntry = !!selectedAccount;
  const week = Array.from({ length: 7 }, (_, i) => shift(day, i - 6));
  const amounts = week.map((d) => total(items(d)));
  const weekTotal = amounts.reduce((sum, amount) => sum + amount, 0);
  const peak = Math.max(1, ...amounts);
  const pretty = (d) =>
    d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  const byAccount = new Map(accounts.map((a) => [a.id, a]));
  const availableAccounts = accounts.map((a) => {
    const spent = total(expenses.filter((r) => r.accountId === a.id));
    const received = a.type === credit ? 0 : total(income.filter((r) => r.accountId === a.id));
    return {
      ...a,
      trackedBalance: a.opening + (a.type === credit ? spent : received - spent),
    };
  });
  const days = new Set(
    Array.from({ length: range }, (_, i) => stamp(shift(today, -i))),
  );
  const period = expenses.filter((r) => days.has(r.day));
  const periodIncome = total(income.filter((r) => days.has(r.day)));
  const breakdown = categories
    .map((category, i) => ({
      category,
      color: colors[i],
      amount: total(period.filter((r) => r.category === category)),
    }))
    .filter((x) => x.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const periodTotal = total(period);
  const dailyTotals = new Map();
  for (const r of period)
    dailyTotals.set(r.day, (dailyTotals.get(r.day) || 0) + r.amount);
  const biggestDay = [...dailyTotals].sort((a, b) => b[1] - a[1])[0];
  const dateLabel = (value) => {
    const [year, month, date] = value.split("-").map(Number);
    return new Date(year, month - 1, date, 12).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };
  const searchRows = query.trim()
    ? rows.filter((r) => matchesEntry(r, query, byAccount.get(r.accountId)))
    : [];
  function editExpense(r) {
    edit({ ...r, value: (r.amount / 100).toFixed(2) });
  }
  function saveAccount() {
    const name = draft.name.trim();
    const input = draft.value.trim().replace(",", ".");
    if (!name) return Alert.alert("Enter an account name");
    if (!/^\d{1,9}(\.\d{0,2})?$/.test(input))
      return Alert.alert("Enter a valid starting balance", "You can enter 0.");
    const account = {
      id: draft.id || `account-${randomUUID()}`,
      name,
      type: draft.type,
      opening: parseAmount(draft.value),
    };
    commit({
      ...data,
      accounts: draft.id
        ? accounts.map((a) => (a.id === account.id ? account : a))
        : [...accounts, account],
    }, true, draft.resume ? { ...draft.resume, accountId: account.id } : null);
  }
  function expenseRow(r, withDate = false) {
    return (
      <Pressable
        key={r.id}
        accessibilityRole="button"
        style={[s.row, s.expenseRow]}
        onPress={() => editExpense(r)}
      >
        <View
          style={[
            s.dot,
            {
              backgroundColor: isIncome(r) ? mint : colors[categories.indexOf(r.category)] || muted,
            },
          ]}
        />
        <View style={{ flex: 1, gap: 4 }}>
          <Label numberOfLines={1}>{r.note || r.category}</Label>
          <Label size={13} color={muted}>
            {[
              isIncome(r) && "Income",
              r.note && r.category,
              byAccount.get(r.accountId)?.name,
              withDate && r.day,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Label>
        </View>
        <Label color={isIncome(r) ? mint : "white"}>{isIncome(r) ? "+" : ""}{money(r.amount)}</Label>
        <Label color={muted}>›</Label>
      </Pressable>
    );
  }
  function save() {
    if (!canSaveEntry) return;
    const amount = parseAmount(draft.value);
    if (!amount)
      return Alert.alert(
        "Enter a positive amount with up to two decimal places.",
      );
    const entry = {
      id: draft.id || randomUUID(),
      day: draft.day,
      amount,
      kind: incomeDraft ? "income" : "expense",
      category: draft.category,
      note: draft.note.trim(),
      accountId: selectedAccount?.id ?? null,
    };
    commit({
      ...data,
      rows: [entry, ...rows.filter((r) => r.id !== entry.id)],
    });
  }
  return (
    <MotionContext.Provider value={motion}>
      <LinearGradient
        style={{ flex: 1 }}
        colors={["#303033", "#1c1c1f", "#101012"]}
      >
        <StatusBar barStyle="light-content" />
        <View pointerEvents="none" style={s.ambientGlow} />
        <View pointerEvents="none" style={s.ambientGlowLow} />
        <AppSafeArea>
          <View style={[s.body, tablet && s.tabletShell]} pointerEvents="box-none">
            <View style={[s.row, s.header, tablet && s.tabletHeader]}>
              <View style={s.headerTitle}>
                <Image
                  source={require("./assets/Budgy-Icon-Header.png")}
                  style={s.brandMark}
                  accessible={false}
                />
                <Label size={24} style={{ letterSpacing: -0.65 }}>
                  {tab === "Home" ? "Budgy" : tab}
                </Label>
              </View>
              <Button
                title="⚙"
                label="Settings"
                onPress={() => edit({ settings: true })}
              />
            </View>
            <BlurTargetView ref={dockBackdrop} style={s.body}>
            <Animated.View testID="tab-screen" style={[s.body, screenStyle]}>
              {tab === "Home" && (
                <>
                  <ScrollView
                    ref={homeScroll}
                    showsVerticalScrollIndicator={false}
                    style={s.body}
                    contentContainerStyle={[
                      s.stack,
                      tablet && s.tabletStack,
                      {
                        paddingBottom:
                          dockClearance + homeActionGap + homeActionHeight + 18,
                      },
                    ]}
                  >
                    <View style={s.topMenu}>
                      {["Overview", "Expenses", "Income"].map((label) => {
                        const selected = label === homeMenu;
                        return (
                          <Pressable
                            key={label}
                            accessibilityRole="button"
                            accessibilityLabel={label}
                            accessibilityState={{ selected }}
                            style={[s.menuCell, selected && s.menuCellActive]}
                            onPress={() => {
                              setHomeMenu(label);
                              homeScroll.current?.scrollTo({
                                y: 0,
                                animated: motion,
                              });
                            }}
                          >
                            <Text
                              numberOfLines={1}
                              maxFontSizeMultiplier={1.25}
                              style={[s.menuText, selected && s.menuTextActive]}
                            >
                              {label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <View style={[s.sectionStack, twoPane && homeMenu !== "Expenses" && s.tabletSplit]}>
                      {homeMenu !== "Expenses" && <View style={[s.sectionStack, twoPane && s.tabletPane]}>
                        <Card style={s.hero}>
                          <Label color={muted} size={15}>
                            {homeMenu === "Income" ? "Daily income" : "Daily spending"}
                          </Label>
                          <Text
                            adjustsFontSizeToFit
                            minimumFontScale={0.42}
                            numberOfLines={1}
                            style={s.heroAmount}
                          >
                            {money(total(homeMenu === "Income" ? incomeList : list))}
                          </Text>
                          <View style={s.heroDate}>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Previous day"
                              style={s.dateArrow}
                              onPress={() => setDate(shift(day, -1))}
                            >
                              <Label size={22}>‹</Label>
                            </Pressable>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Return to today"
                              style={s.datePill}
                              onPress={() => setDate(null)}
                            >
                              <Label size={13} color="#202410">
                                {current ? "Today" : pretty(day)}
                              </Label>
                            </Pressable>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Next day"
                              disabled={current}
                              accessibilityState={{ disabled: current }}
                              style={[s.dateArrow, current && s.disabled]}
                              onPress={() => setDate(shift(day, 1))}
                            >
                              <Label size={22}>›</Label>
                            </Pressable>
                          </View>
                        </Card>
                    {homeMenu === "Overview" && (
                      <>
                        <Card style={s.timeline}>
                          <View style={s.timelineHeading}>
                            <Label size={13}>Last 7 days</Label>
                            <Label size={12} color={muted}>
                              {pretty(day)}
                            </Label>
                          </View>
                          <View style={s.timelineCells}>
                            <View pointerEvents="none" style={s.timelineRail} />
                            {week.map((d, i) => {
                              const selected = i === week.length - 1;
                              return (
                                <Pressable
                                  key={stamp(d)}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected }}
                                  accessibilityLabel={
                                    pretty(d) + " " + money(amounts[i])
                                  }
                                  onPress={() => setDate(d)}
                                  style={s.timelineDay}
                                >
                                  <View
                                    style={[
                                      s.timelineDot,
                                      {
                                        width: selected
                                          ? 22
                                          : 6 + (10 * amounts[i]) / peak,
                                        opacity:
                                          selected || amounts[i] > 0 ? 1 : 0.48,
                                        backgroundColor: selected
                                          ? "#f8f8fa"
                                          : amounts[i] > 0
                                            ? mint
                                            : "#a7a7ad",
                                      },
                                    ]}
                                  />
                                  <Label
                                    size={11}
                                    color={selected ? "#f5f5f7" : muted}
                                  >
                                    {d.toLocaleDateString("en-US", {
                                      weekday: "short",
                                    })}
                                  </Label>
                                </Pressable>
                              );
                            })}
                          </View>
                        </Card>
                        <View style={s.summary}>
                          {[
                            ["7-day total", money(weekTotal)],
                            ["Daily avg.", money(weekTotal / 7)],
                            ["Expenses", String(list.length)],
                          ].map(([label, value]) => (
                            <Card key={label} style={s.summaryCard}>
                              <Label size={12} color={muted} numberOfLines={1}>
                                {label}
                              </Label>
                              <Text
                                adjustsFontSizeToFit
                                minimumFontScale={0.62}
                                numberOfLines={1}
                                style={s.summaryValue}
                              >
                                {value}
                              </Text>
                            </Card>
                          ))}
                        </View>
                      </>
                    )}
                      </View>}
                      <View style={[s.sectionStack, twoPane && homeMenu !== "Expenses" && s.tabletPane]}>
                    {homeMenu !== "Income" && (
                    <>
                    <View style={[s.row, s.expensesHeading]}>
                      <Label size={21}>Expenses</Label>
                      {homeMenu === "Expenses" && !current && (
                        <Button title="Today" onPress={() => setDate(null)} />
                      )}
                    </View>
                    <Card>
                      {!list.length && (
                        <View
                          style={{
                            alignItems: "center",
                            paddingVertical: 18,
                            gap: 8,
                          }}
                        >
                          <Label size={20}>No expenses yet</Label>
                          <Label color={muted} size={14}>
                            Add a purchase to start tracking.
                          </Label>
                        </View>
                      )}
                      {list.map((r) => expenseRow(r))}
                    </Card>
                    </>
                    )}
                    {homeMenu !== "Expenses" && (
                      <>
                        <View style={[s.row, s.expensesHeading]}>
                          <Label size={21}>{homeMenu === "Income" ? "Income entries" : "Income"}</Label>
                          {homeMenu === "Overview" && <Label color={mint}>{money(total(incomeList))}</Label>}
                        </View>
                        <Card>
                          {incomeList.length === 0
                            ? <Label color={muted}>No income for this day.</Label>
                            : incomeList.map((r) => expenseRow(r))}
                        </Card>
                      </>
                    )}
                      </View>
                    </View>
                  </ScrollView>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Add transaction"
                    style={[s.add, { bottom: dockClearance + homeActionGap }]}
                    onPress={() =>
                      edit({
                        day: stamp(day),
                        kind: homeMenu === "Income" ? "income" : "expense",
                        category: homeMenu === "Income" ? incomeCategories[0] : categories[0],
                        value: "",
                        note: "",
                        accountId:
                          byAccount.has(data.defaultAccountId) &&
                          (homeMenu !== "Income" || byAccount.get(data.defaultAccountId)?.type !== credit)
                            ? data.defaultAccountId
                            : null,
                      })
                    }
                  >
                    <Text style={s.addPlus}>+</Text>
                  </Pressable>
                </>
              )}
              {tab === "Stats" && (
                <ScrollView
                  style={s.body}
                  contentContainerStyle={[
                    s.stack,
                    tablet && s.tabletStack,
                    { paddingBottom: dockClearance + 18 },
                  ]}
                >
                  <View style={s.wrap}>
                    {[7, 30].map((n) => (
                      <Button
                        key={n}
                        title={`${n} days`}
                        active={range === n}
                        onPress={() => setRange(n)}
                      />
                    ))}
                  </View>
                  <View style={[s.sectionStack, twoPane && s.tabletSplit]}>
                    <View style={[s.sectionStack, twoPane && s.tabletPane]}>
                  <Card>
                    <Label size={14} color={muted}>
                      Total spending
                    </Label>
                    <Label size={38}>{money(periodTotal)}</Label>
                    <Label color={muted}>
                      {period.length}{" "}
                      {period.length === 1 ? "expense" : "expenses"}
                    </Label>
                  </Card>
                  <Card>
                    <View style={s.row}>
                      <Label color={muted}>Daily average</Label>
                      <Label>{money(Math.round(periodTotal / range))}</Label>
                    </View>
                    <View style={s.row}>
                      <Label color={muted}>Highest-spend day</Label>
                      <Label>
                        {biggestDay
                          ? `${dateLabel(biggestDay[0])} · ${money(biggestDay[1])}`
                          : "—"}
                      </Label>
                    </View>
                  </Card>
                  <Card>
                    <View style={s.row}>
                      <Label color={muted}>Total income</Label>
                      <Label color={mint}>{money(periodIncome)}</Label>
                    </View>
                    <View style={s.row}>
                      <Label color={muted}>Net cash flow</Label>
                      <Label>{money(periodIncome - periodTotal)}</Label>
                    </View>
                  </Card>
                    </View>
                    <View style={[s.sectionStack, twoPane && s.tabletPane]}>
                  <Label size={22}>Spending by category</Label>
                  <Card>
                    {!breakdown.length && (
                      <Label color={muted}>No expenses in this period.</Label>
                    )}
                    {breakdown.map(({ category, color, amount }) => (
                      <View key={category} style={{ gap: 7 }}>
                        <View style={s.row}>
                          <Label>{category}</Label>
                          <Label>{money(amount)}</Label>
                        </View>
                        <View style={s.track}>
                          <View
                            style={[
                              s.fill,
                              {
                                backgroundColor: color,
                                width: `${(100 * amount) / periodTotal}%`,
                              },
                            ]}
                          />
                        </View>
                      </View>
                    ))}
                  </Card>
                    </View>
                  </View>
                </ScrollView>
              )}
              {tab === "Search" && (
                <FlatList
                  style={s.body}
                  contentContainerStyle={[
                    s.stack,
                    tablet && s.tabletStack,
                    { paddingBottom: dockClearance + 18 },
                  ]}
                  keyboardShouldPersistTaps="handled"
                  data={searchRows}
                  keyExtractor={(r) => r.id}
                  ListHeaderComponent={
                    <TextInput
                      keyboardAppearance="dark"
                      selectionColor={mint}
                      accessibilityLabel="Search transactions"
                      style={[s.cardSurface, s.input]}
                      placeholder="Search transactions"
                      placeholderTextColor={muted}
                      autoCorrect={false}
                      clearButtonMode="while-editing"
                      value={query}
                      onChangeText={setQuery}
                      returnKeyType="search"
                    />
                  }
                  ListEmptyComponent={
                    <Card>
                      <Label color={muted}>
                        {query.trim()
                          ? "No matching transactions."
                          : "Search by type, note, category, date, account, or amount."}
                      </Label>
                    </Card>
                  }
                  renderItem={({ item }) => <Card style={s.searchCard}>{expenseRow(item, true)}</Card>}
                />
              )}
              {tab === "Accounts" && (
                <ScrollView
                  style={s.body}
                  contentContainerStyle={[
                    s.stack,
                    tablet && s.tabletStack,
                    { paddingBottom: dockClearance + 18 },
                  ]}
                >
                  <Button
                    active
                    title="＋  Add account"
                    textColor="#ffffff"
                    onPress={() =>
                      edit({ account: true, type: cash, name: "", value: "" })
                    }
                  />
                  {!availableAccounts.length && (
                    <Card>
                      <Label size={20}>No accounts yet</Label>
                      <Label>
                        Add a Cash, Bank, or Credit Card account to track its balance.
                      </Label>
                    </Card>
                  )}
                  {!!availableAccounts.length && <View style={[s.sectionStack, twoPane && s.tabletGrid]}>
                  {availableAccounts.map((a) => (
                    <Card key={a.id} style={twoPane && { width: accountCardWidth }}>
                      <View style={s.row}>
                        <View style={{ flex: 1, gap: 4 }}>
                          <Label size={20}>{a.name}</Label>
                          <Label size={14}>
                            {a.type}
                          </Label>
                        </View>
                        <Button
                          title="Edit"
                          textColor="#ffffff"
                          label={`Edit ${a.name}`}
                          onPress={() =>
                            edit({
                              ...a,
                              account: true,
                              value: (a.opening / 100).toFixed(2),
                              lockedType: rows.some(
                                (r) => r.accountId === a.id,
                              ),
                            })
                          }
                        />
                      </View>
                      <Label size={14}>
                        {a.type === credit ? "Amount owed" : a.type === bank ? "Bank balance" : "Cash balance"}
                      </Label>
                      <Label size={29}>
                        {data.hideAccountBalances
                          ? "••••"
                          : money(a.trackedBalance)}
                      </Label>
                    </Card>
                  ))}
                  </View>}
                  <Label size={13}>
                    Balances are calculated from your starting amounts and
                    transactions logged in Budgy. No bank connection.
                  </Label>
                </ScrollView>
              )}
            </Animated.View>
            </BlurTargetView>
            <View pointerEvents="box-none" style={s.dockPosition}>
              <View
                style={[s.tabBar, tablet && s.tabletTabBar]}
                onLayout={({
                  nativeEvent: {
                    layout: { width, height },
                  },
                }) =>
                  setDock((prev) =>
                    prev.width === width && prev.height === height
                      ? prev
                      : { width, height },
                  )
                }
              >
                <FrostedTabSurface target={dockBackdrop} />
                {measured && (
                  <Animated.View
                    pointerEvents="none"
                    accessible={false}
                    importantForAccessibility="no-hide-descendants"
                    testID="tab-selection"
                    style={[
                      s.indicator,
                      s.selectedTab,
                      {
                        width: cellWidth,
                        transform: [
                          {
                            translateX: indicator.interpolate({
                              inputRange: [0, tabs.length - 1],
                              outputRange: [
                                0,
                                (tabs.length - 1) * (cellWidth + dockGap),
                              ],
                              extrapolate: "clamp",
                            }),
                          },
                        ],
                      },
                    ]}
                  />
                )}
                {tabs.map((name) => (
                  <TabItem
                    key={name}
                    name={name}
                    selected={name === tab}
                    measured={measured}
                    labelColor={tab === "Accounts" ? "#ffffff" : undefined}
                    onSelect={switchTab}
                  />
                ))}
              </View>
            </View>
          </View>
        </AppSafeArea>
        <Modal
          visible={!!draft}
          presentationStyle="pageSheet"
          animationType={motion ? "slide" : "none"}
          onRequestClose={() => !busy && edit(draft?.resume ?? null)}
        >
          <KeyboardAvoidingView behavior="padding" style={s.page}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[s.stack, tablet && s.tabletForm]}
            >
              <View style={s.row}>
                <Label size={22}>
                  {draft?.sync
                    ? "Cloud sync"
                    : draft?.settings
                    ? "Settings"
                    : draft?.currency
                      ? "Currency"
                      : draft?.account
                        ? draft.id
                          ? "Edit account"
                          : "Add account"
                        : draft?.id
                          ? `Edit ${entryLabel}`
                          : "Add transaction"}
                </Label>
                <Button title="Close" onPress={() => !busy && edit(draft?.resume ?? null)} />
              </View>
              {draft?.sync ? (
                <Card>
                  <Label color={muted} size={14}>
                    Sync income, expenses, and balances on iPhone and Android.
                    Records stay on this device until you choose Enable sync.
                  </Label>
                  {!authReady ? <Label>Checking sign-in…</Label> : session ? (
                    <>
                      <Label numberOfLines={1}>{session.user.email}</Label>
                      {!data.sync?.enabled && (
                        <>
                          <Label color={muted} size={14}>
                            Enabling sync sends a copy of your transactions, balances, and settings to Budgy’s private cloud database.
                          </Label>
                          <Button title={syncConsent ? "Cloud copy allowed" : "Allow a cloud copy"}
                            active={syncConsent} onPress={() => setSyncConsent(!syncConsent)} />
                        </>
                      )}
                      <Button active
                        disabled={cloudWorking || (!data.sync?.enabled && !syncConsent)}
                        title={data.sync?.enabled ? "Sync now" : "Enable sync"}
                        onPress={() => data.sync?.enabled ? exchange() : exchange(true)} />
                      <Button title="Sign out on this device" disabled={cloudWorking} onPress={signOutCloud} />
                    </>
                  ) : (
                    <>
                      <Label>New to Budgy Cloud?</Label>
                      <Label color={muted} size={14}>
                        1. Enter your email and choose a password with at least 8 characters.
                      </Label>
                      <Label color={muted} size={14}>
                        2. Tap Create Budgy account, then open the verification link in your email.
                      </Label>
                      <Label color={muted} size={14}>
                        3. Return and tap Sign in. Use the same account on both phones.
                      </Label>
                      {!!cloudMessage && (
                        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ color: "#f5f5f7", fontSize: 14 }}>{cloudMessage}</Text>
                      )}
                      <TextInput accessibilityLabel="Sync email" style={[s.cardSurface,s.input]} autoCapitalize="none"
                        placeholder="Email" placeholderTextColor={muted} keyboardType="email-address"
                        keyboardAppearance="dark" autoComplete="email" value={syncEmail} onChangeText={setSyncEmail} />
                      <TextInput accessibilityLabel="Sync password" style={[s.cardSurface,s.input]}
                        placeholder="Password" placeholderTextColor={muted} secureTextEntry keyboardAppearance="dark"
                        value={syncPassword} onChangeText={setSyncPassword} />
                      <Button active title="Sign in" disabled={cloudWorking} onPress={() => cloudAuth(false)} />
                      <Button title="Create Budgy account" disabled={cloudWorking} onPress={() => cloudAuth(true)} />
                    </>
                  )}
                  {!!session && !!cloudMessage && <Label color={muted} size={14}>{cloudMessage}</Label>}
                </Card>
              ) : draft?.settings ? (
                <>
                  <Card>
                    <View style={s.row}>
                      <Label>Cloud sync</Label>
                      <Button title="Manage" label="Manage cloud sync"
                        onPress={() => { setCloudMessage(""); setSyncConsent(false); edit({ sync: true }); }} />
                    </View>
                    <Label color={muted} size={13}>
                      {data.sync?.enabled ? "Sync is enabled for this device." : "Optional. Sync your records across phones."}
                    </Label>
                  </Card>
                  <Card>
                    <View style={s.row}>
                      <Label>Currency</Label>
                      <Button
                        title={code + " ⌄"}
                        onPress={() => edit({ currency: true })}
                      />
                    </View>
                    <Label size={13} color={muted}>
                      Applies to transactions and account balances.
                    </Label>
                  </Card>
                  <Card>
                    <Label>Default expense account</Label>
                    <View style={s.wrap}>
                      <Button
                        title="Choose each time"
                        active={!data.defaultAccountId}
                        onPress={() =>
                          commit({ ...data, defaultAccountId: null }, false)
                        }
                      />
                      {accounts.map((a) => (
                        <Button
                          key={a.id}
                          title={a.name}
                          active={data.defaultAccountId === a.id}
                          onPress={() =>
                            commit({ ...data, defaultAccountId: a.id }, false)
                          }
                        />
                      ))}
                    </View>
                    <Label size={13} color={muted}>
                      New expenses start with this selection; you can change it
                      before saving.
                    </Label>
                  </Card>
                  <Card>
                    <Label>Default Stats period</Label>
                    <View style={s.wrap}>
                      {[7, 30].map((n) => (
                        <Button
                          key={n}
                          title={`${n} days`}
                          active={(data.statsRange || 30) === n}
                          onPress={() => {
                            setRange(n);
                            commit({ ...data, statsRange: n }, false);
                          }}
                        />
                      ))}
                    </View>
                  </Card>
                  <Card>
                    <Label>Account balances on screen</Label>
                    <View style={s.wrap}>
                      <Button
                        title="Show"
                        active={!data.hideAccountBalances}
                        onPress={() =>
                          commit({ ...data, hideAccountBalances: false }, false)
                        }
                      />
                      <Button
                        title="Hide"
                        active={!!data.hideAccountBalances}
                        onPress={() =>
                          commit({ ...data, hideAccountBalances: true }, false)
                        }
                      />
                    </View>
                  </Card>
                  <Card>
                    <Label>About Budgy</Label>
                    <Label size={14} color={muted}>
                      Version {config.expo.version}
                    </Label>
                    <Label size={14} color={muted}>
                      Transactions and accounts stay on this device unless you turn on Cloud sync.
                    </Label>
                  </Card>
                </>
              ) : draft?.currency ? (
                <>
                  <Label color={muted}>
                    Changing currency relabels all amounts without converting
                    them.
                  </Label>
                  <View style={s.wrap}>
                    {codes.map((c) => (
                      <Button
                        key={c}
                        active={code === c}
                        title={c}
                        onPress={() => commit({ ...data, code: c })}
                      />
                    ))}
                  </View>
                </>
              ) : draft?.account ? (
                <>
                  <TextInput
                    keyboardAppearance="dark"
                    selectionColor={mint}
                    accessibilityLabel="Account name"
                    style={[s.cardSurface, s.input]}
                    placeholder="Account name"
                    placeholderTextColor={muted}
                    maxLength={40}
                    autoFocus
                    value={draft.name}
                    onChangeText={(name) => edit({ ...draft, name })}
                  />
                  <View style={s.wrap}>
                    {(draft.lockedType ? [draft.type] : [cash, bank, credit]).map(
                      (type) => (
                        <Button
                          key={type}
                          title={type}
                          active={draft.type === type}
                          onPress={() => edit({ ...draft, type })}
                        />
                      ),
                    )}
                  </View>
                  <Label>
                    {draft.type === credit
                      ? "Starting amount owed"
                      : draft.type === bank
                        ? "Starting bank balance"
                        : "Starting cash balance"}
                  </Label>
                  <TextInput
                    keyboardAppearance="dark"
                    selectionColor={mint}
                    accessibilityLabel={
                      draft.type === credit
                        ? "Starting amount owed"
                        : draft.type === bank
                        ? "Starting bank balance"
                        : "Starting cash balance"
                    }
                    style={[s.cardSurface, s.input]}
                    value={draft.value}
                    keyboardType="decimal-pad"
                    maxLength={12}
                    placeholder="0.00"
                    placeholderTextColor={muted}
                    onChangeText={(value) => edit({ ...draft, value })}
                  />
                  <Label size={14} color={muted}>
                    {draft.type === credit
                      ? "New expenses add to what you owe."
                      : "Income adds to this balance; expenses subtract from it."}
                  </Label>
                  <Button
                    active
                    title={busy ? "Saving…" : "Save account"}
                    onPress={saveAccount}
                  />
                </>
              ) : (
                draft && (
                  <>
                    {!draft.id && (
                      <View style={s.wrap}>
                        {["Expense", "Income"].map((label) => {
                          const kind = label.toLowerCase();
                          return (
                            <Button
                              key={kind}
                              title={label}
                              active={entryLabel === kind}
                              onPress={() => {
                                if (entryLabel === kind) return;
                                edit({
                                  ...draft,
                                  kind,
                                  category: kind === "income" ? incomeCategories[0] : categories[0],
                                  accountId:
                                    kind === "income" && byAccount.get(draft.accountId)?.type === credit
                                      ? null
                                      : draft.accountId,
                                });
                              }}
                            />
                          );
                        })}
                      </View>
                    )}
                    <Label color={mint}>
                      {draft.day} · {code}
                    </Label>
                    <TextInput
                      keyboardAppearance="dark"
                      selectionColor={mint}
                      autoFocus={!!draft.id}
                      accessibilityLabel="Amount"
                      keyboardType="decimal-pad"
                      placeholder="0.00"
                      placeholderTextColor={muted}
                      style={[s.cardSurface, s.input, { fontSize: 36 }]}
                      value={draft.value}
                      onChangeText={(value) => edit({ ...draft, value })}
                    />
                    <View style={s.wrap}>
                      {(incomeDraft ? incomeCategories : categories).map((category) => (
                        <Button
                          key={category}
                          title={category}
                          active={draft.category === category}
                          onPress={() => edit({ ...draft, category })}
                        />
                      ))}
                    </View>
                    <TextInput
                      keyboardAppearance="dark"
                      selectionColor={mint}
                      style={[s.cardSurface, s.input]}
                      placeholder="Note (optional)"
                      placeholderTextColor={muted}
                      maxLength={80}
                      value={draft.note}
                      onChangeText={(note) => edit({ ...draft, note })}
                    />
                    <Label>Account</Label>
                    {!selectedAccount && (
                      <Label color={muted} size={14}>
                        {eligibleAccounts.length
                            ? "Choose an account before saving."
                            : incomeDraft
                              ? "Add a Cash or Bank account to record income."
                              : "Add an account to record this expense."}
                      </Label>
                    )}
                    {eligibleAccounts.length === 0 ? (
                      <Button
                        title="Add account"
                        onPress={() =>
                          edit({ account: true, type: cash, name: "", value: "0", resume: draft })
                        }
                      />
                    ) : (
                        <View style={s.wrap}>
                          {eligibleAccounts.map((a) => (
                            <Button
                              key={a.id}
                              title={a.name}
                              active={draft.accountId === a.id}
                              onPress={() =>
                                edit({ ...draft, accountId: a.id })
                              }
                            />
                          ))}
                        </View>
                    )}
                    <Button
                      active
                      disabled={busy || !canSaveEntry}
                      title={busy ? "Saving…" : `Save ${entryLabel}`}
                      onPress={save}
                    />
                    {draft.id && (
                      <Button
                        title={`Delete ${entryLabel}`}
                        onPress={() =>
                          Alert.alert(
                            `Delete ${entryLabel}?`,
                            draft.note || draft.category,
                            [
                              { text: "Cancel" },
                              {
                                text: "Delete",
                                style: "destructive",
                                onPress: () =>
                                  commit({
                                    ...data,
                                    rows: rows.filter((r) => r.id !== draft.id),
                                  }),
                              },
                            ],
                          )
                        }
                      />
                    )}
                  </>
                )
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        </Modal>
      </LinearGradient>
    </MotionContext.Provider>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#151517" },
  body: { flex: 1 },
  tabletShell: { width: "100%", maxWidth: 1120, alignSelf: "center" },
  tabletHeader: { paddingHorizontal: 28 },
  tabletStack: { paddingHorizontal: 28 },
  sectionStack: { gap: 18 },
  tabletSplit: { flexDirection: "row", alignItems: "flex-start", gap: 20 },
  tabletPane: { flex: 1, minWidth: 0 },
  tabletGrid: { flexDirection: "row", flexWrap: "wrap", gap: 20 },
  tabletTabBar: { maxWidth: 540 },
  tabletForm: { width: "100%", maxWidth: 620, alignSelf: "center" },
  header: { paddingHorizontal: 19, paddingTop: 8, paddingBottom: 2 },
  headerTitle: { flexDirection: "row", alignItems: "center", gap: 11 },
  brandMark: { width: 43, height: 43, borderRadius: 12 },
  ambientGlow: {
    position: "absolute",
    top: 3,
    right: -85,
    width: 308,
    height: 325,
    borderRadius: 180,
    backgroundColor: "#b6b6c120",
    transform: [{ rotate: "-12deg" }],
  },
  ambientGlowLow: {
    position: "absolute",
    top: 285,
    left: -130,
    width: 360,
    height: 335,
    borderRadius: 190,
    backgroundColor: "#b6b6c113",
  },
  topMenu: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 2,
    padding: 3,
    borderRadius: 27,
    backgroundColor: "#222225be",
    borderWidth: 1,
    borderColor: "#e3e3e91b",
  },
  menuCell: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  menuCellActive: {
    backgroundColor: "#ededf31f",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#ededf32a",
  },
  menuText: { fontSize: 12, color: muted, fontWeight: "600" },
  menuTextActive: { color: mint, fontWeight: "700" },
  hero: { alignItems: "center", padding: 14, gap: 5 },
  heroAmount: {
    alignSelf: "stretch",
    textAlign: "center",
    color: "#fafafc",
    fontSize: 75,
    fontWeight: "500",
    letterSpacing: -5,
    fontVariant: ["tabular-nums"],
  },
  heroDate: { flexDirection: "row", gap: 9, alignItems: "center" },
  dateArrow: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: { opacity: 0.25 },
  datePill: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 16,
    backgroundColor: mint,
    borderRadius: 15,
  },
  timeline: { padding: 14, gap: 3 },
  timelineHeading: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 3,
  },
  timelineCells: { flexDirection: "row", position: "relative" },
  timelineRail: {
    position: "absolute",
    left: "7%",
    right: "7%",
    height: 6,
    top: 12,
    borderRadius: 4,
    backgroundColor: "#bfbfc533",
  },
  timelineDay: {
    minHeight: 44,
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    paddingTop: 11,
    gap: 6,
  },
  timelineDot: { height: 8, borderRadius: 5 },
  summary: { flexDirection: "row", gap: 7 },
  summaryCard: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 12,
    paddingHorizontal: 9,
    gap: 5,
  },
  summaryValue: {
    color: "#f8f8fa",
    fontSize: 18,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  expensesHeading: { paddingHorizontal: 2 },
  dockPosition: {
    position: "absolute",
    left: 15,
    right: 15,
    bottom: dockBottom,
    alignItems: "center",
  },
  tabBar: {
    width: "100%",
    maxWidth: 450,
    flexDirection: "row",
    padding: dockPadding,
    gap: dockGap,
    borderRadius: 34,
    borderWidth: dockBorder,
    borderColor: "#dbe0ed63",
    borderTopColor: "#f4f4faa1",
    shadowColor: "#000000",
    shadowOpacity: 0.32,
    shadowRadius: 17,
    shadowOffset: { width: 0, height: 7 },
  },
  dockFrost: { borderRadius: 34, borderCurve: "continuous" },
  dockFrostFallback: { backgroundColor: "#2d2d32dd" },
  tab: {
    flex: 1,
    minWidth: 0,
    minHeight: 54,
    paddingVertical: 6,
    paddingHorizontal: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 3,
    borderRadius: 28,
  },
  indicator: {
    position: "absolute",
    top: dockInset,
    bottom: dockInset,
    left: dockInset,
    borderRadius: 28,
  },
  tabIconPlate: {
    width: 51,
    height: 31,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  selectedTab: { backgroundColor: "#111115b8" },
  tabLabel: { fontSize: 11, fontWeight: "700", textAlign: "center" },
  tabIcon: { width: 24, height: 22 },
  homeRoof: {
    position: "absolute",
    top: 4,
    left: 6,
    width: 12,
    height: 12,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderTopLeftRadius: 2,
    transform: [{ rotate: "45deg" }],
  },
  homeWalls: {
    position: "absolute",
    left: 5,
    top: 9,
    width: 14,
    height: 12,
    borderWidth: 2,
    borderTopWidth: 0,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  homeDoor: {
    position: "absolute",
    bottom: 2,
    left: 10,
    width: 4,
    height: 7,
    borderRadius: 1,
  },
  chartIcon: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    gap: 2,
    paddingBottom: 2,
  },
  chartBar: { width: 5, borderRadius: 1.5 },
  searchRing: {
    position: "absolute",
    left: 3,
    top: 2,
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 2,
  },
  searchHandle: {
    position: "absolute",
    left: 15,
    top: 15,
    width: 8,
    height: 2,
    borderRadius: 1,
    transform: [{ rotate: "45deg" }],
  },
  cardIcon: {
    position: "absolute",
    top: 3,
    left: 2,
    width: 20,
    height: 16,
    borderRadius: 4,
    borderWidth: 2,
  },
  cardStripe: { position: "absolute", left: 4, top: 8, width: 16, height: 2 },
  cardChip: {
    position: "absolute",
    left: 6,
    top: 13,
    width: 5,
    height: 2,
    borderRadius: 1,
  },
  surfaceFill: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  surfaceClip: { overflow: "hidden" },
  specular: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#e6e6ec3a",
    borderTopColor: "#f5f5fa52",
    borderBottomColor: "#b6b6bc27",
  },
  activeSpecular: { borderColor: "#e3f48454", borderTopColor: "#e9fa9b6b" },
  dot: { width: 10, height: 10, borderRadius: 5 },
  expenseRow: { paddingVertical: 6 },
  track: {
    height: 7,
    borderRadius: 4,
    backgroundColor: "#ffffff18",
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: 4 },
  stack: { padding: 19, gap: 18 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  button: {
    paddingHorizontal: 15,
    minHeight: 44,
    minWidth: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 26,
  },
  cardSurface: {
    backgroundColor: "#252528d9",
    borderWidth: 1,
    borderColor: "#e4e4ea22",
    borderRadius: 24,
  },
  cardContent: { padding: 19, gap: 14 },
  searchCard: { paddingHorizontal: 16, paddingVertical: 10 },
  add: {
    position: "absolute",
    right: 21,
    width: homeActionHeight,
    height: homeActionHeight,
    borderRadius: homeActionHeight / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fbfbfd",
    shadowColor: "#08080a",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.55,
    shadowRadius: 12,
  },
  addPlus: {
    color: "#17171a",
    fontSize: 35,
    fontWeight: "400",
    lineHeight: 39,
  },
  input: {
    color: "white",
    padding: 16,
    fontSize: 18,
  },
});

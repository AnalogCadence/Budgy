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
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import Storage from "@react-native-async-storage/async-storage";
import config from "./app.json";

const mint = "#cbe754",
  muted = "#b7bba9",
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
          tintColor={active ? "#3d4b228a" : "#22281ba1"}
          style={style}
        />
      ) : (
        <LinearGradient
          colors={
            active
              ? ["#424c29", "#30391f", "#202818"]
              : ["#333b29ed", "#252c20eb", "#171c15ed"]
          }
          locations={[0, 0.5, 1]}
          style={style}
        />
      )}
      <LinearGradient
        colors={[active ? "#d9ed7a2b" : "#f8ffe01a", "#ffffff00", "#00000028"]}
        style={style}
      />
      <View style={[style, s.specular, active && s.activeSpecular]} />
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

function animate(value, toValue, duration) {
  const animation = Animated.timing(value, {
    toValue,
    duration,
    easing: Easing.out(Easing.cubic),
    useNativeDriver: true,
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
        if (motion) animate(scale, 0.96, 95);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        if (motion) animate(scale, 1, 180);
        onPressOut?.(event);
      }}
    />
  );
}

function TabItem({ name, selected, measured, onSelect }) {
  const motion = useContext(MotionContext);
  const [jiggle] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!motion) jiggle.setValue(1);
    return () => jiggle.stopAnimation();
  }, [jiggle, motion]);

  const color = selected ? "#11140d" : "#c1c3b7";
  const iconMotion = motion
    ? {
        transform: [
          {
            rotate: jiggle.interpolate({
              inputRange: [0, 0.25, 0.55, 0.78, 1],
              outputRange: ["0deg", "-10deg", "8deg", "-4deg", "0deg"],
            }),
          },
          {
            scale: jiggle.interpolate({
              inputRange: [0, 0.32, 1],
              outputRange: [1, 1.12, 1],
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
          jiggle.setValue(0);
          animate(jiggle, 1, 340);
        }
        onSelect(name);
      }}
      style={s.tab}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          s.tabIconPlate,
          iconMotion,
          !measured && selected && s.selectedTab,
        ]}
      >
        <TabIcon name={name} color={color} />
      </Animated.View>
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.25}
        style={[s.tabLabel, { color: selected ? "#f7f8ef" : "#c1c3b7" }]}
      >
        {name}
      </Text>
    </Pressable>
  );
}

function Button({ title, onPress, active = false, label, style, disabled = false }) {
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
      <Label color={active ? mint : "#f4f6e9"}>{title}</Label>
    </Pressable>
  );
}
function Glass({ children }) {
  return (
    <BlurView intensity={44} tint="dark" style={s.glass}>
      <LinearGradient
        colors={["#e0e9b915", "#e0e9b906"]}
        style={{ padding: 19, gap: 14 }}
      >
        {children}
      </LinearGradient>
    </BlurView>
  );
}
export default function App() {
  const [data, setData] = useState(null),
    [today, setToday] = useState(new Date()),
    [date, setDate] = useState(null);
  const [draft, edit] = useState(null),
    [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("Home"),
    [query, setQuery] = useState(""),
    [range, setRange] = useState(30);
  const motion = useMotionAllowed();
  const [dock, setDock] = useState({ width: 0, height: 66 });
  const [progress] = useState(() => new Animated.Value(1));
  const [indicator] = useState(() => new Animated.Value(0));
  const previousTab = useRef(tab);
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
          outputRange: [0.6, 1],
        }),
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [7, 0],
            }),
          },
        ],
      }
    : null;

  useLayoutEffect(() => {
    const changed = previousTab.current !== tab;
    previousTab.current = tab;
    if (!motion) {
      indicator.setValue(activeIndex);
      progress.setValue(1);
    } else if (changed) {
      progress.setValue(0);
      animate(progress, 1, 205);
      animate(indicator, activeIndex, 230);
    }
  }, [activeIndex, indicator, motion, progress, tab]);
  useEffect(
    () => () => {
      progress.stopAnimation();
      indicator.stopAnimation();
    },
    [indicator, progress],
  );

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
    if (busy) return;
    setBusy(true);
    try {
      await Storage.setItem(key, JSON.stringify(next));
      setData(next);
      if (close) edit(resume);
    } catch {
      Alert.alert("Could not save", "Please try again.");
    } finally {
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
      id: draft.id || `account-${Date.now()}`,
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
      id: draft.id || String(Date.now()),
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
        colors={["#252c13", "#12170d", "#080b08"]}
      >
        <StatusBar barStyle="light-content" />
        <View pointerEvents="none" style={s.ambientGlow} />
        <View pointerEvents="none" style={s.ambientGlowLow} />
        <SafeAreaView style={s.body}>
          <View style={s.body} pointerEvents="box-none">
            <View style={[s.row, s.header]}>
              <View style={s.headerTitle}>
                <View style={s.brandMark} accessible={false}>
                  <Text style={s.brandLetter}>B</Text>
                  <View style={s.brandDot} />
                </View>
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
            <Animated.View style={[s.body, screenStyle]}>
              {tab === "Home" && (
                <>
                  <ScrollView
                    ref={homeScroll}
                    showsVerticalScrollIndicator={false}
                    style={s.body}
                    contentContainerStyle={[
                      s.stack,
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
                    {homeMenu !== "Expenses" && (
                        <View style={s.hero}>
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
                              <Label size={13} color="#17200a">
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
                        </View>
                    )}
                    {homeMenu === "Overview" && (
                      <>
                        <View style={s.timeline}>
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
                                          ? "#f8faec"
                                          : amounts[i] > 0
                                            ? mint
                                            : "#a5a895",
                                      },
                                    ]}
                                  />
                                  <Label
                                    size={11}
                                    color={selected ? "#f5f6ee" : muted}
                                  >
                                    {d.toLocaleDateString("en-US", {
                                      weekday: "short",
                                    })}
                                  </Label>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                        <View style={s.summary}>
                          {[
                            ["7-day total", money(weekTotal)],
                            ["Daily avg.", money(weekTotal / 7)],
                            ["Expenses", String(list.length)],
                          ].map(([label, value]) => (
                            <View key={label} style={s.summaryCard}>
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
                            </View>
                          ))}
                        </View>
                      </>
                    )}
                    {homeMenu !== "Income" && (
                    <>
                    <View style={[s.row, s.expensesHeading]}>
                      <Label size={21}>Expenses</Label>
                      {homeMenu === "Expenses" && !current && (
                        <Button title="Today" onPress={() => setDate(null)} />
                      )}
                    </View>
                    <Glass>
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
                    </Glass>
                    </>
                    )}
                    {homeMenu !== "Expenses" && (
                      <>
                        <View style={[s.row, s.expensesHeading]}>
                          <Label size={21}>{homeMenu === "Income" ? "Income entries" : "Income"}</Label>
                          {homeMenu === "Overview" && <Label color={mint}>{money(total(incomeList))}</Label>}
                        </View>
                        <Glass>
                          {incomeList.length === 0
                            ? <Label color={muted}>No income for this day.</Label>
                            : incomeList.map((r) => expenseRow(r))}
                        </Glass>
                      </>
                    )}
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
                  <Glass>
                    <Label size={14} color={muted}>
                      Total spending
                    </Label>
                    <Label size={38}>{money(periodTotal)}</Label>
                    <Label color={muted}>
                      {period.length}{" "}
                      {period.length === 1 ? "expense" : "expenses"}
                    </Label>
                  </Glass>
                  <Glass>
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
                  </Glass>
                  <Glass>
                    <View style={s.row}>
                      <Label color={muted}>Total income</Label>
                      <Label color={mint}>{money(periodIncome)}</Label>
                    </View>
                    <View style={s.row}>
                      <Label color={muted}>Net cash flow</Label>
                      <Label>{money(periodIncome - periodTotal)}</Label>
                    </View>
                  </Glass>
                  <Label size={22}>Spending by category</Label>
                  <Glass>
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
                  </Glass>
                </ScrollView>
              )}
              {tab === "Search" && (
                <FlatList
                  style={s.body}
                  contentContainerStyle={[
                    s.stack,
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
                      style={s.input}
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
                    <Label color={muted}>
                      {query.trim()
                        ? "No matching transactions."
                        : "Search by type, note, category, date, account, or amount."}
                    </Label>
                  }
                  renderItem={({ item }) => expenseRow(item, true)}
                />
              )}
              {tab === "Accounts" && (
                <ScrollView
                  style={s.body}
                  contentContainerStyle={[
                    s.stack,
                    { paddingBottom: dockClearance + 18 },
                  ]}
                >
                  <Button
                    active
                    title="＋  Add account"
                    onPress={() =>
                      edit({ account: true, type: cash, name: "", value: "" })
                    }
                  />
                  {!availableAccounts.length && (
                    <Glass>
                      <Label size={20}>No accounts yet</Label>
                      <Label color={muted}>
                        Add a Cash, Bank, or Credit Card account to track its balance.
                      </Label>
                    </Glass>
                  )}
                  {availableAccounts.map((a) => (
                    <Glass key={a.id}>
                      <View style={s.row}>
                        <View style={{ flex: 1, gap: 4 }}>
                          <Label size={20}>{a.name}</Label>
                          <Label size={14} color={muted}>
                            {a.type}
                          </Label>
                        </View>
                        <Button
                          title="Edit"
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
                      <Label color={muted} size={14}>
                        {a.type === credit ? "Amount owed" : a.type === bank ? "Bank balance" : "Cash balance"}
                      </Label>
                      <Label size={29} color={mint}>
                        {data.hideAccountBalances
                          ? "••••"
                          : money(a.trackedBalance)}
                      </Label>
                    </Glass>
                  ))}
                  <Label color={muted} size={13}>
                    Balances are calculated from your starting amounts and
                    transactions logged in Budgy. No bank connection.
                  </Label>
                </ScrollView>
              )}
            </Animated.View>
            <View pointerEvents="box-none" style={s.dockPosition}>
              <View
                style={s.tabBar}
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
                <GlassSurface radius={34} />
                {measured && (
                  <Animated.View
                    pointerEvents="none"
                    accessible={false}
                    importantForAccessibility="no-hide-descendants"
                    style={[
                      s.indicator,
                      s.selectedTab,
                      {
                        width: Math.min(51, cellWidth),
                        left:
                          dockInset + (cellWidth - Math.min(51, cellWidth)) / 2,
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
                    onSelect={switchTab}
                  />
                ))}
              </View>
            </View>
          </View>
        </SafeAreaView>
        <Modal
          visible={!!draft}
          presentationStyle="pageSheet"
          animationType={motion ? "slide" : "none"}
          onRequestClose={() => !busy && edit(draft?.resume ?? null)}
        >
          <KeyboardAvoidingView behavior="padding" style={s.page}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={s.stack}
            >
              <View style={s.row}>
                <Label size={22}>
                  {draft?.settings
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
              {draft?.settings ? (
                <>
                  <Glass>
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
                  </Glass>
                  <Glass>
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
                  </Glass>
                  <Glass>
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
                  </Glass>
                  <Glass>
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
                  </Glass>
                  <Glass>
                    <Label>About Budgy</Label>
                    <Label size={14} color={muted}>
                      Version {config.expo.version}
                    </Label>
                    <Label size={14} color={muted}>
                      Your transactions and accounts stay on this device.
                    </Label>
                  </Glass>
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
                    style={s.input}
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
                    style={s.input}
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
                      style={[s.input, { fontSize: 36 }]}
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
                      style={s.input}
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
  page: { flex: 1, backgroundColor: "#11150d" },
  body: { flex: 1 },
  header: { paddingHorizontal: 19, paddingTop: 8, paddingBottom: 2 },
  headerTitle: { flexDirection: "row", alignItems: "center", gap: 11 },
  brandMark: {
    width: 43,
    height: 43,
    backgroundColor: "#f7f8ee",
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
  },
  brandLetter: {
    color: "#161b10",
    fontSize: 25,
    fontWeight: "800",
    marginRight: 3,
  },
  brandDot: {
    position: "absolute",
    right: 8,
    bottom: 10,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#748820",
  },
  ambientGlow: {
    position: "absolute",
    top: 3,
    right: -85,
    width: 308,
    height: 325,
    borderRadius: 180,
    backgroundColor: "#a0ad3020",
    transform: [{ rotate: "-12deg" }],
  },
  ambientGlowLow: {
    position: "absolute",
    top: 285,
    left: -130,
    width: 360,
    height: 335,
    borderRadius: 190,
    backgroundColor: "#82972b13",
  },
  topMenu: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 2,
    padding: 3,
    borderRadius: 27,
    backgroundColor: "#181d13b3",
    borderWidth: 1,
    borderColor: "#d9e1aa1b",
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
    backgroundColor: "#dfe9c31f",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#dfe9c32a",
  },
  menuText: { fontSize: 12, color: muted, fontWeight: "600" },
  menuTextActive: { color: "#f8faec", fontWeight: "700" },
  hero: { alignItems: "center", paddingVertical: 9, gap: 5 },
  heroAmount: {
    alignSelf: "stretch",
    textAlign: "center",
    color: "#fafbf1",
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
  timeline: {
    borderRadius: 24,
    padding: 14,
    backgroundColor: "#181e13c9",
    borderWidth: 1,
    borderColor: "#dce3b91c",
    gap: 3,
  },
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
    backgroundColor: "#bad18d33",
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
    borderRadius: 19,
    backgroundColor: "#242a19ac",
    borderWidth: 1,
    borderColor: "#d6e3b21c",
  },
  summaryValue: {
    color: "#f8faee",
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
    backgroundColor: "#171b13ee",
    borderWidth: dockBorder,
    borderColor: "#c2c9a734",
    borderTopColor: "#e3e7c84b",
    shadowColor: "#000000",
    shadowOpacity: 0.6,
    shadowRadius: 17,
    shadowOffset: { width: 0, height: 7 },
  },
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
    top: dockInset + 6,
    height: 31,
    left: dockInset,
    borderRadius: 18,
  },
  tabIconPlate: {
    width: 51,
    height: 31,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  selectedTab: { backgroundColor: "#fbfcf4" },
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
    borderColor: "#e6edcc3a",
    borderTopColor: "#f5fad452",
    borderBottomColor: "#b8c2a127",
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
  glass: {
    borderWidth: 1,
    borderColor: "#e1e9b626",
    borderTopColor: "#e1e9b63a",
    borderRadius: 24,
    overflow: "hidden",
  },
  add: {
    position: "absolute",
    right: 21,
    width: homeActionHeight,
    height: homeActionHeight,
    borderRadius: homeActionHeight / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fbfcf5",
    shadowColor: "#060703",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.55,
    shadowRadius: 12,
  },
  addPlus: {
    color: "#171c10",
    fontSize: 35,
    fontWeight: "400",
    lineHeight: 39,
  },
  input: {
    color: "white",
    backgroundColor: "#202619",
    borderWidth: 1,
    borderColor: "#c9d39c38",
    borderRadius: 18,
    padding: 16,
    fontSize: 18,
  },
});

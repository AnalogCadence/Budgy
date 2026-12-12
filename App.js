import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Modal,
  TextInput,
  Alert,
  StatusBar,
  SafeAreaView,
  KeyboardAvoidingView,
  StyleSheet,
  AppState,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import Storage from "@react-native-async-storage/async-storage";

const mint = "#76ffda",
  muted = "#b5bed1",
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
function total(rows) {
  return rows.reduce((s, r) => s + r.amount, 0);
}
function Label({ children, size = 16, color = "white", style }) {
  return (
    <Text style={[{ fontSize: size, color, fontWeight: "600" }, style]}>
      {children}
    </Text>
  );
}
function Button({ title, onPress, active = false, label, style }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label || title}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        active && { backgroundColor: mint },
        style,
        pressed && { opacity: 0.65 },
      ]}
    >
      <Label color={active ? "#082521" : "white"}>{title}</Label>
    </Pressable>
  );
}
function Glass({ children }) {
  return (
    <BlurView intensity={44} tint="dark" style={s.glass}>
      <LinearGradient
        colors={["#ffffff20", "#ffffff05"]}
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
  async function load() {
    try {
      const raw = await Storage.getItem(key);
      const saved = raw ? JSON.parse(raw) : { rows: [], code: "USD" };
      if (!Array.isArray(saved.rows) || !codes.includes(saved.code))
        throw Error();
      setData(saved);
    } catch {
      Alert.alert(
        "Could not open expenses",
        "Your saved data has been left untouched.",
        [{ text: "Retry", onPress: load }],
      );
    }
  }
  useEffect(() => {
    load();
    const refresh = () => setToday(new Date());
    const timer = setInterval(refresh, 30000),
      sub = AppState.addEventListener("change", refresh);
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  async function commit(next) {
    if (busy) return;
    setBusy(true);
    try {
      await Storage.setItem(key, JSON.stringify(next));
      setData(next);
      edit(null);
    } catch {
      Alert.alert("Could not save", "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  if (!data) return <View style={s.page} />;
  const { rows, code } = data,
    day = date || today,
    current = stamp(day) === stamp(today);
  const money = (n) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
    }).format(n / 100);
  const items = (d) => rows.filter((r) => r.day === stamp(d));
  const list = items(day);
  const week = Array.from({ length: 7 }, (_, i) => shift(day, i - 6));
  const amounts = week.map((d) => total(items(d))),
    peak = Math.max(1, ...amounts);
  const pretty = (d) =>
    d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  function save() {
    const amount = parseAmount(draft.value);
    if (!amount)
      return Alert.alert(
        "Enter a positive amount with up to two decimal places.",
      );
    const entry = {
      id: draft.id || String(Date.now()),
      day: draft.day,
      amount,
      category: draft.category,
      note: draft.note.trim(),
    };
    commit({
      ...data,
      rows: [entry, ...rows.filter((r) => r.id !== entry.id)],
    });
  }
  return (
    <LinearGradient
      style={{ flex: 1 }}
      colors={["#163c44", "#10172c", "#080b14"]}
    >
      <StatusBar barStyle="light-content" />
      <View
        style={{
          position: "absolute",
          top: 120,
          right: -85,
          width: 240,
          height: 240,
          borderRadius: 130,
          backgroundColor: "#746cff44",
        }}
      />
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.stack}>
          <View style={s.row}>
            <Label size={31} style={{ letterSpacing: -1.4 }}>
              Budgy<Text style={{ color: mint }}>.</Text>
            </Label>
            <Button
              title={code + " ⌄"}
              label="Currency"
              onPress={() => edit({ currency: true })}
            />
          </View>
          <Glass>
            <View style={s.row}>
              <Button
                title="‹"
                label="Previous day"
                onPress={() => setDate(shift(day, -1))}
              />
              <Pressable onPress={() => setDate(null)}>
                <Label color={mint}>
                  {current ? "Today · " : ""}
                  {pretty(day)}
                </Label>
              </Pressable>
              <Button
                title="›"
                label="Next day"
                style={{ opacity: current ? 0.25 : 1 }}
                onPress={() => !current && setDate(shift(day, 1))}
              />
            </View>
            <Label color={muted} size={14}>
              Daily spending
            </Label>
            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              style={{
                color: "white",
                fontSize: 46,
                fontWeight: "700",
                letterSpacing: -1.6,
              }}
            >
              {money(total(list))}
            </Text>
            <View style={s.row}>
              {week.map((d, i) => (
                <Pressable
                  key={stamp(d)}
                  accessibilityLabel={pretty(d) + " " + money(amounts[i])}
                  onPress={() => setDate(d)}
                  style={{
                    flex: 1,
                    alignItems: "center",
                    justifyContent: "flex-end",
                    height: 92,
                    gap: 9,
                  }}
                >
                  <View
                    style={{
                      height: Math.max(4, (64 * amounts[i]) / peak),
                      width: 18,
                      borderRadius: 10,
                      backgroundColor: i === 6 ? mint : "#99baff88",
                    }}
                  />
                  <Label size={12} color={i === 6 ? mint : muted}>
                    {d.toLocaleDateString("en-US", { weekday: "short" })}
                  </Label>
                </Pressable>
              ))}
            </View>
            <View style={s.row}>
              <Label color={muted} size={14}>
                7-day total
              </Label>
              <Label>{money(amounts.reduce((a, b) => a + b, 0))}</Label>
            </View>
          </Glass>
          <View style={s.row}>
            <Label size={22}>Expenses</Label>
            {!current && <Button title="Today" onPress={() => setDate(null)} />}
          </View>
          <Glass>
            {!list.length && (
              <View
                style={{ alignItems: "center", paddingVertical: 18, gap: 8 }}
              >
                <Label size={20}>No expenses yet</Label>
                <Label color={muted} size={14}>
                  Add a purchase to start tracking.
                </Label>
              </View>
            )}
            {list.map((r) => (
              <Pressable
                key={r.id}
                style={[s.row, { paddingVertical: 6 }]}
                onPress={() =>
                  edit({ ...r, value: (r.amount / 100).toFixed(2) })
                }
              >
                <View
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 5,
                    backgroundColor: colors[categories.indexOf(r.category)],
                  }}
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <Label>{r.note || r.category}</Label>
                  {!!r.note && (
                    <Label size={13} color={muted}>
                      {r.category}
                    </Label>
                  )}
                </View>
                <Label>{money(r.amount)}</Label>
                <Label color={muted}>›</Label>
              </Pressable>
            ))}
          </Glass>
        </ScrollView>
        <Button
          active
          title="＋  Add expense"
          style={s.add}
          onPress={() =>
            edit({ day: stamp(day), category: "Food", value: "", note: "" })
          }
        />
      </SafeAreaView>
      <Modal
        visible={!!draft}
        presentationStyle="pageSheet"
        animationType="slide"
        onRequestClose={() => !busy && edit(null)}
      >
        <KeyboardAvoidingView behavior="padding" style={s.page}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.stack}
          >
            <View style={s.row}>
              <Label size={22}>
                {draft?.currency
                  ? "Currency"
                  : draft?.id
                    ? "Edit expense"
                    : "Add expense"}
              </Label>
              <Button title="Close" onPress={() => !busy && edit(null)} />
            </View>
            {draft?.currency ? (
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
            ) : (
              draft && (
                <>
                  <Label color={mint}>
                    {draft.day} · {code}
                  </Label>
                  <TextInput
                    autoFocus
                    accessibilityLabel="Amount"
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    placeholderTextColor={muted}
                    style={[s.input, { fontSize: 36 }]}
                    value={draft.value}
                    onChangeText={(value) => edit({ ...draft, value })}
                  />
                  <View style={s.wrap}>
                    {categories.map((category) => (
                      <Button
                        key={category}
                        title={category}
                        active={draft.category === category}
                        onPress={() => edit({ ...draft, category })}
                      />
                    ))}
                  </View>
                  <TextInput
                    style={s.input}
                    placeholder="Note (optional)"
                    placeholderTextColor={muted}
                    maxLength={80}
                    value={draft.note}
                    onChangeText={(note) => edit({ ...draft, note })}
                  />
                  <Button
                    active
                    title={busy ? "Saving…" : "Save expense"}
                    onPress={save}
                  />
                  {draft.id && (
                    <Button
                      title="Delete expense"
                      onPress={() =>
                        Alert.alert(
                          "Delete expense?",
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
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#101624" },
  stack: { padding: 19, gap: 18 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  button: {
    backgroundColor: "#ffffff14",
    paddingHorizontal: 15,
    minHeight: 44,
    minWidth: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 26,
  },
  glass: {
    borderWidth: 1,
    borderColor: "#ffffff34",
    borderTopColor: "#ffffff66",
    borderRadius: 30,
    overflow: "hidden",
  },
  add: {
    margin: 18,
    height: 58,
    shadowColor: mint,
    shadowOpacity: 0.2,
    shadowRadius: 16,
  },
  input: {
    color: "white",
    backgroundColor: "#ffffff12",
    borderRadius: 18,
    padding: 16,
    fontSize: 18,
  },
});

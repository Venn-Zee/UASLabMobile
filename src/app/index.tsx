import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSippy } from "../lib/useSippy";

type Tab = "Home" | "Statistics" | "Reminder" | "Profile";

const COLORS = {
  blue: "#79A9E8",
  darkBlue: "#34547F",
  lightBlue: "#E5F0FF",
  paleBlue: "#F0F6FF",
  cream: "#FAFAF7",
  white: "#FFFFFF",
  text: "#34445D",
  muted: "#9AA8BA",
  yellow: "#F5CF76",
  gray: "#E9EDF2",
  green: "#8BBFA5",
};

const monthNames = [
  "January", "February", "March", "April",
  "May", "June", "July", "August",
  "September", "October", "November", "December",
];

const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const pad = (n: number) => String(n).padStart(2, "0");

const dateKey = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const quickMinutes = [0, 15, 30, 45];

function App() {
  const [activeTab, setActiveTab] = useState<Tab>("Home");
  const db = useSippy();
  const { reminders } = db;
  const { name: userName, goal, glass_size: glassSize, frequency,
    reminder_enabled: reminderEnabled } = db.profile;
  const today = new Date();

  // Semua statistik dihitung dari drink_logs
  const perDay: Record<string, number> = {};
  const mlPerDay: Record<string, number> = {};
  db.drinks.forEach((d) => {
    const k = dateKey(new Date(d.logged_at));
    perDay[k] = (perDay[k] || 0) + 1;
    mlPerDay[k] = (mlPerDay[k] || 0) + d.ml;
  });
  const waterCount = perDay[dateKey(today)] || 0;

  // Pop-up tambah / edit jadwal
  const [alarmModalVisible, setAlarmModalVisible] = useState(false);
  const [alarmHour, setAlarmHour] = useState(8);
  const [alarmMinute, setAlarmMinute] = useState(0);
  const [editingTime, setEditingTime] = useState<string | null>(null);
  const [alarmError, setAlarmError] = useState("");

  const [selectedDate, setSelectedDate] = useState(today.getDate());
  const [calendarMonth, setCalendarMonth] = useState(today.getMonth());
  const [calendarYear, setCalendarYear] = useState(today.getFullYear());

  const [showModal, setShowModal] = useState("");
  const [editName, setEditName] = useState("");
  const [editGoal, setEditGoal] = useState("");

  // Tanggal diisi setelah komponen tampil di client (menghindari hydration error)
  const [todayLabel, setTodayLabel] = useState("");
  useEffect(() => {
    setTodayLabel(
      new Date().toLocaleDateString("en-US", {
        weekday: "long",
        day: "numeric",
        month: "long",
      })
    );
  }, []);

  // Konfirmasi minum
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [drinkTime, setDrinkTime] = useState("");

  const openDrinkConfirm = () => {
    const now = new Date();
    const date = now.toLocaleDateString("en-US", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const time = now.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    setDrinkTime(`${date} · ${time}`);
    setConfirmVisible(true);
  };

  const confirmDrink = () => {
    db.addDrink();
    setConfirmVisible(false);
  };

  const progress = Math.min(waterCount / goal, 1);
  const remaining = Math.max(goal - waterCount, 0);
  const totalML = mlPerDay[dateKey(today)] || 0;

  const openAddAlarm = () => {
    setEditingTime(null);
    setAlarmHour(8);
    setAlarmMinute(0);
    setAlarmError("");
    setAlarmModalVisible(true);
  };

  const openEditAlarm = (time: string) => {
    const [h, m] = time.split(":").map(Number);
    setEditingTime(time);
    setAlarmHour(h);
    setAlarmMinute(m);
    setAlarmError("");
    setAlarmModalVisible(true);
  };

  const saveAlarm = async () => {
    const time = `${pad(alarmHour)}:${pad(alarmMinute)}`;

    if (reminders.some((r) => r.time === time && r.time !== editingTime)) {
      setAlarmError("You already have a schedule at this time.");
      return;
    }

    const current = reminders.find((r) => r.time === editingTime);
    const ok = current
      ? await db.updateReminder(current.id, { time })
      : await db.addReminder(time);
    if (ok) setAlarmModalVisible(false);
    else setAlarmError("Could not save. Check your connection.");
  };

  const deleteAlarm = (time: string) => {
    const item = reminders.find((r) => r.time === time);
    if (item) db.deleteReminder(item.id);
  };

  const toggleAlarm = (time: string) => {
    const item = reminders.find((r) => r.time === time);
    if (item) db.updateReminder(item.id, { enabled: !item.enabled });
  };

  const stepHour = (delta: number) => {
    setAlarmError("");
    setAlarmHour((prev) => (prev + delta + 24) % 24);
  };

  const stepMinute = (delta: number) => {
    setAlarmError("");
    setAlarmMinute((prev) => (prev + delta + 60) % 60);
  };

  const changeMonth = (direction: number) => {
    let newMonth = calendarMonth + direction;
    let newYear = calendarYear;

    if (newMonth > 11) {
      newMonth = 0;
      newYear++;
    } else if (newMonth < 0) {
      newMonth = 11;
      newYear--;
    }

    setCalendarMonth(newMonth);
    setCalendarYear(newYear);
    setSelectedDate(1);
  };

  const getCalendarStatus = (day: number) => {
    const amount = perDay[dateKey(new Date(calendarYear, calendarMonth, day))] || 0;

    if (amount >= goal) return "complete";
    if (amount >= goal * 0.5) return "almost";
    return "incomplete";
  };

  const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
  const firstDay = new Date(calendarYear, calendarMonth, 1).getDay();

  const calendarCells = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const weeklyData = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + i);
    return { day: weekDays[d.getDay()], glasses: perDay[dateKey(d)] || 0 };
  });

  // Ringkasan untuk bulan yang sedang dilihat di kalender
  const monthPrefix = dateKey(new Date(calendarYear, calendarMonth, 1)).slice(0, 8);
  const monthCounts = Object.entries(perDay)
    .filter(([k]) => k.startsWith(monthPrefix))
    .map(([, v]) => v);
  const monthTotal = monthCounts.reduce((a, b) => a + b, 0);
  const monthAverage = (monthTotal / Math.max(monthCounts.length, 1)).toFixed(1);
  const successfulDays = monthCounts.filter((v) => v >= goal).length;

  let bestStreak = 0;
  let streak = 0;
  let previous = 0;
  Object.keys(perDay).filter((k) => perDay[k] >= goal).sort().forEach((k) => {
    const day = Date.parse(k) / 86400000;
    streak = day - previous === 1 ? streak + 1 : 1;
    previous = day;
    bestStreak = Math.max(bestStreak, streak);
  });

  const tabItems: {
    name: Tab;
    icon: keyof typeof Ionicons.glyphMap;
    activeIcon: keyof typeof Ionicons.glyphMap;
  }[] = [
    { name: "Home", icon: "home-outline", activeIcon: "home" },
    { name: "Statistics", icon: "stats-chart-outline", activeIcon: "stats-chart" },
    { name: "Reminder", icon: "notifications-outline", activeIcon: "notifications" },
    { name: "Profile", icon: "person-outline", activeIcon: "person" },
  ];

  const renderHeader = (title: string, subtitle?: string) => (
    <View style={styles.pageHeader}>
      <View>
        <Text style={styles.pageTitle}>{title}</Text>
        {subtitle && <Text style={styles.pageSubtitle}>{subtitle}</Text>}
      </View>
      <View style={styles.headerIcon}>
        <Ionicons name="water" size={22} color={COLORS.blue} />
      </View>
    </View>
  );

  // HOME PAGE
  const renderHome = () => (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      <View style={styles.homeHeader}>
        <View>
          <Text style={styles.greeting}>Hello, {userName}!</Text>
          <Text style={styles.homeSubtitle}>A Little Sip, A Healthier Day.</Text>
        </View>
        <TouchableOpacity
          style={styles.notificationButton}
          onPress={() => setActiveTab("Reminder")}
        >
          <Ionicons name="notifications-outline" size={23} color={COLORS.darkBlue} />
        </TouchableOpacity>
      </View>

      <View style={styles.dateRow}>
        <Ionicons name="calendar-outline" size={15} color={COLORS.blue} />
        <Text style={styles.dateText}>{todayLabel}</Text>
      </View>

      <View style={styles.progressCard}>
        <Text style={styles.cardEyebrow}>YOUR DAILY PROGRESS</Text>
        <View style={styles.progressNumbers}>
          <Text style={styles.bigNumber}>{waterCount}</Text>
          <Text style={styles.goalNumber}> / {goal} glasses</Text>
        </View>
        <View style={styles.progressTrack}>
          <View
            style={[styles.progressFill, { width: `${progress * 100}%` }]}
          />
        </View>
        <View style={styles.progressFooter}>
          <Text style={styles.progressFooterText}>
            {Math.round(progress * 100)}% completed
          </Text>
          <Text style={styles.progressFooterText}>
            {remaining} glasses left
          </Text>
        </View>
      </View>

      <View style={styles.glassSection}>
        <Text style={styles.sectionTitle}>Your water glass</Text>
        <Text style={styles.sectionSubtitle}>
          Every sip counts. Keep going!
        </Text>

        <View style={styles.glassOuter}>
          <View style={styles.glassTop}>
            <View style={styles.glassTopInner} />
          </View>
          <View style={styles.glassBody}>
            <View
              style={[styles.waterFill, { height: `${progress * 100}%` }]}
            />
            <View style={styles.glassShine} />
            
          </View>
          <View style={styles.glassBase} />
        </View>

        <Text style={styles.glassCaption}>
          {waterCount >= goal
            ? "Daily goal completed! Great job!"
            : remaining > 0
            ? `${remaining} more glasses to reach your goal`
            : "Keep drinking water!"}
        </Text>
      </View>

      <View style={styles.actionRow}>
        <TouchableOpacity
          style={styles.addButton}
          onPress={openDrinkConfirm}
          activeOpacity={0.8}
        >
          <Ionicons name="add-circle-outline" size={23} color="white" />
          <Text style={styles.addButtonText}>Log a Drink</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.summaryCard}>
        <View style={styles.summaryIcon}>
          <Ionicons name="water-outline" size={21} color={COLORS.blue} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.summaryTitle}>Today's intake</Text>
          <Text style={styles.summaryDescription}>
            {totalML.toLocaleString()} ml of water consumed
          </Text>
        </View>
        <Text style={styles.summaryValue}>
          {waterCount}/{goal}
        </Text>
      </View>

    </ScrollView>
  );

  // STATISTICS PAGE
  const renderStatistics = () => (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {renderHeader("Statistics", "Track your hydration habits")}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Monthly Calendar</Text>

        <View style={styles.monthNavigation}>
          <TouchableOpacity onPress={() => changeMonth(-1)}>
            <Ionicons name="chevron-back" size={23} color={COLORS.darkBlue} />
          </TouchableOpacity>

          <Text style={styles.monthTitle}>
            {monthNames[calendarMonth]} {calendarYear}
          </Text>

          <TouchableOpacity onPress={() => changeMonth(1)}>
            <Ionicons name="chevron-forward" size={23} color={COLORS.darkBlue} />
          </TouchableOpacity>
        </View>

        <View style={styles.calendarGrid}>
          {weekDays.map((day) => (
            <View key={day} style={styles.calendarCell}>
              <Text style={styles.weekDay}>{day}</Text>
            </View>
          ))}

          {calendarCells.map((day, index) => {
            if (day === null) {
              return <View key={`empty-${index}`} style={styles.calendarCell} />;
            }

            const status = getCalendarStatus(day);
            const isSelected = selectedDate === day;

            const bgColor =
              status === "complete"
                ? COLORS.blue
                : status === "almost"
                ? COLORS.yellow
                : COLORS.gray;

            return (
              <TouchableOpacity
                key={day}
                style={styles.calendarCell}
                onPress={() => setSelectedDate(day)}
              >
                <View
                  style={[
                    styles.calendarDay,
                    { backgroundColor: bgColor },
                    isSelected && styles.selectedDay,
                  ]}
                >
                  <Text
                    style={[
                      styles.calendarDayText,
                      (status === "complete" || isSelected) && {
                        color: "white",
                      },
                    ]}
                  >
                    {day}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.legendRow}>
          <Legend color={COLORS.blue} label="Completed" />
          <Legend color={COLORS.yellow} label="Almost" />
          <Legend color={COLORS.gray} label="Incomplete" />
        </View>

        <View style={styles.selectedDateInfo}>
          <Text style={styles.selectedDateTitle}>
            {monthNames[calendarMonth]} {selectedDate}
          </Text>
          <Text style={styles.selectedDateAmount}>
            {perDay[dateKey(new Date(calendarYear, calendarMonth, selectedDate))] || 0}{" "}
            glasses recorded
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.chartHeader}>
          <View>
            <Text style={styles.sectionTitle}>Weekly Overview</Text>
            <Text style={styles.sectionSubtitle}>Your last 7 days</Text>
          </View>
          <Ionicons name="bar-chart-outline" size={23} color={COLORS.blue} />
        </View>

        <View style={styles.chartContainer}>
          {weeklyData.map((item) => {
            const barHeight = Math.min(
              (item.glasses / Math.max(goal, 1)) * 130,
              130
            );

            return (
              <View key={item.day} style={styles.barColumn}>
                <Text style={styles.barValue}>{item.glasses}</Text>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: barHeight,
                        backgroundColor:
                          item.glasses >= goal ? COLORS.blue : "#BFD7F5",
                      },
                    ]}
                  />
                </View>
                <Text style={styles.barLabel}>{item.day}</Text>
              </View>
            );
          })}
        </View>
      </View>

      <Text style={styles.sectionTitleOutside}>Monthly Summary</Text>
      <View style={styles.statsGrid}>
        <StatCard
          icon="water-outline"
          label="Total intake"
          value={`${monthTotal} glasses`}
        />
        <StatCard
          icon="analytics-outline"
          label="Daily average"
          value={`${monthAverage} glasses`}
        />
        <StatCard
          icon="trophy-outline"
          label="Goals reached"
          value={`${successfulDays} days`}
        />
        <StatCard icon="flame-outline" label="Best streak" value={`${bestStreak} days`} />
      </View>
    </ScrollView>
  );

  // REMINDER PAGE
  const renderReminder = () => (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {renderHeader("Reminder", "Stay hydrated throughout the day")}

      <View style={styles.reminderHero}>
        <View style={styles.reminderHeroIcon}>
          <Ionicons name="notifications" size={35} color={COLORS.blue} />
        </View>
        <Text style={styles.reminderHeroTitle}>Time to hydrate!</Text>
        <Text style={styles.reminderHeroSubtitle}>
          A little reminder to take care of yourself.
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.settingRow}>
          <View style={styles.settingIcon}>
            <Ionicons name="notifications-outline" size={21} color={COLORS.blue} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingTitle}>Enable Reminder</Text>
            <Text style={styles.settingDescription}>
              Turn your reminders on or off
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.switchTrack, reminderEnabled && styles.switchActive]}
            onPress={() => db.updateProfile({ reminder_enabled: !reminderEnabled })}
          >
            <View
              style={[
                styles.switchThumb,
                reminderEnabled && styles.switchThumbActive,
              ]}
            />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.sectionHeaderRow}>
          <View>
            <Text style={styles.sectionTitle}>Reminder Schedule</Text>
            <Text style={styles.sectionSubtitle}>
              Tap a time to edit, or use the bin to delete
            </Text>
          </View>
          <Ionicons name="time-outline" size={23} color={COLORS.blue} />
        </View>

        <View style={{ opacity: reminderEnabled ? 1 : 0.45 }}>
          {reminders.length === 0 && (
            <Text style={styles.emptyText}>
              No schedules yet. Tap "Add Schedule" to create one.
            </Text>
          )}

          {reminders.map((item, index) => (
            <View
              key={item.time}
              style={[
                styles.alarmRow,
                index < reminders.length - 1 && styles.alarmRowBorder,
              ]}
            >
              <TouchableOpacity
                style={styles.alarmInfo}
                onPress={() => openEditAlarm(item.time)}
                activeOpacity={0.7}
              >
                <Text
                  style={[styles.alarmTime, !item.enabled && styles.alarmTimeOff]}
                >
                  {item.time}
                </Text>
                <Text style={styles.alarmLabel}>{frequency}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.switchTrack, item.enabled && styles.switchActive]}
                onPress={() => toggleAlarm(item.time)}
              >
                <View
                  style={[
                    styles.switchThumb,
                    item.enabled && styles.switchThumbActive,
                  ]}
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.alarmDelete}
                onPress={() => deleteAlarm(item.time)}
              >
                <Ionicons name="trash-outline" size={19} color="#D96C6C" />
              </TouchableOpacity>
            </View>
          ))}
        </View>

        <TouchableOpacity style={styles.addScheduleButton} onPress={openAddAlarm}>
          <Ionicons name="add" size={19} color={COLORS.blue} />
          <Text style={styles.addScheduleText}>Add Schedule</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Reminder Frequency</Text>
        <Text style={styles.sectionSubtitle}>
          How often should we remind you?
        </Text>

        {["Every day", "Weekdays", "Weekends"].map((item) => (
          <TouchableOpacity
            key={item}
            style={styles.frequencyRow}
            onPress={() => db.updateProfile({ frequency: item })}
          >
            <Text style={styles.frequencyText}>{item}</Text>
            <Ionicons
              name={frequency === item ? "radio-button-on" : "radio-button-off"}
              size={21}
              color={frequency === item ? COLORS.blue : COLORS.muted}
            />
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );

  // PROFILE PAGE
  const renderProfile = () => (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {renderHeader("My Profile", "Manage your personal information")}

      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={42} color={COLORS.blue} />
        </View>
        <Text style={styles.profileName}>{userName}</Text>
        <Text style={styles.profileSubtitle}>Sippy member</Text>

        <TouchableOpacity
          style={styles.editProfileButton}
          onPress={() => {
            setEditName(userName);
            setShowModal("edit");
          }}
        >
          <Ionicons name="create-outline" size={16} color={COLORS.darkBlue} />
          <Text style={styles.editProfileText}>Edit Profile</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitleOutside}>Your Overview</Text>
      <View style={styles.profileStats}>
        <View style={styles.profileStatItem}>
          <Ionicons name="water" size={21} color={COLORS.blue} />
          <Text style={styles.profileStatValue}>
            {waterCount}/{goal}
          </Text>
          <Text style={styles.profileStatLabel}>Today's Intake</Text>
        </View>
        <View style={styles.profileStatDivider} />
        <View style={styles.profileStatItem}>
          <Ionicons name="trophy" size={21} color={COLORS.yellow} />
          <Text style={styles.profileStatValue}>{goal}</Text>
          <Text style={styles.profileStatLabel}>Daily Goal</Text>
        </View>
      </View>

      <Text style={styles.sectionTitleOutside}>Settings</Text>
      <View style={styles.card}>
        <MenuItem
          icon="person-outline"
          title="Edit Profile"
          subtitle="Change your display name"
          onPress={() => {
            setEditName(userName);
            setShowModal("edit");
          }}
        />
        <MenuItem
          icon="water-outline"
          title="Daily Water Goal"
          subtitle={`${goal} glasses per day`}
          onPress={() => {
            setEditGoal(String(goal));
            setShowModal("goal");
          }}
        />
        <MenuItem
          icon="beaker-outline"
          title="Glass Size"
          subtitle={`${glassSize} ml per glass`}
          onPress={() => setShowModal("glass")}
        />
        <MenuItem
          icon="notifications-outline"
          title="Reminder Settings"
          subtitle="Manage your reminders"
          onPress={() => setActiveTab("Reminder")}
        />
        <MenuItem
          icon="information-circle-outline"
          title="About Application"
          subtitle="Learn more about Sippy"
          onPress={() => setShowModal("about")}
          last
        />
      </View>

      <Text style={styles.profileFooter}>Made by Group 1</Text>
      <Text style={styles.profileVersion}>Sippy Water Tracker · Version 1.0</Text>
    </ScrollView>
  );

  const renderModal = () => (
    <Modal
      visible={showModal !== ""}
      transparent
      animationType="fade"
      onRequestClose={() => setShowModal("")}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {showModal === "edit"
                ? "Edit Profile"
                : showModal === "goal"
                ? "Daily Water Goal"
                : showModal === "glass"
                ? "Glass Size"
                : "About Sippy"}
            </Text>
            <TouchableOpacity onPress={() => setShowModal("")}>
              <Ionicons name="close" size={24} color={COLORS.text} />
            </TouchableOpacity>
          </View>

          {showModal === "edit" && (
            <>
              <Text style={styles.inputLabel}>Your name</Text>
              <TextInput
                style={styles.textInput}
                value={editName}
                onChangeText={setEditName}
                placeholder="Enter your name"
                placeholderTextColor={COLORS.muted}
              />
              <TouchableOpacity
                style={styles.modalPrimaryButton}
                onPress={() => {
                  if (editName.trim()) db.updateProfile({ name: editName.trim() });
                  setShowModal("");
                }}
              >
                <Text style={styles.modalPrimaryText}>Save Changes</Text>
              </TouchableOpacity>
            </>
          )}

          {showModal === "goal" && (
            <>
              <Text style={styles.inputLabel}>Choose your daily goal</Text>
              <View style={styles.choiceGrid}>
                {[6, 8, 10, 12].map((value) => (
                  <TouchableOpacity
                    key={value}
                    style={[
                      styles.choiceButton,
                      Number(editGoal) === value && styles.choiceActive,
                    ]}
                    onPress={() => setEditGoal(String(value))}
                  >
                    <Text
                      style={[
                        styles.choiceText,
                        Number(editGoal) === value && { color: "white" },
                      ]}
                    >
                      {value} glasses
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity
                style={styles.modalPrimaryButton}
                onPress={() => {
                  const value = Number(editGoal);
                  if (value >= 1 && value <= 30) db.updateProfile({ goal: value });
                  setShowModal("");
                }}
              >
                <Text style={styles.modalPrimaryText}>Save Goal</Text>
              </TouchableOpacity>
            </>
          )}

          {showModal === "glass" && (
            <>
              <Text style={styles.inputLabel}>Choose glass capacity</Text>
              {[150, 200, 250, 300, 350, 500].map((value) => (
                <TouchableOpacity
                  key={value}
                  style={styles.glassChoice}
                  onPress={() => {
                    db.updateProfile({ glass_size: value });
                    setShowModal("");
                  }}
                >
                  <Text style={styles.frequencyText}>{value} ml</Text>
                  <Ionicons
                    name={glassSize === value ? "radio-button-on" : "radio-button-off"}
                    size={21}
                    color={glassSize === value ? COLORS.blue : COLORS.muted}
                  />
                </TouchableOpacity>
              ))}
            </>
          )}

          {showModal === "about" && (
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.aboutLogo}>
                <Ionicons name="water" size={30} color={COLORS.blue} />
              </View>
              <Text style={styles.aboutName}>Sippy</Text>
              <Text style={styles.aboutDescription}>
                Sippy is a simple water tracker application designed to help
                users monitor their daily water intake and build healthier
                hydration habits.
              </Text>
              <View style={styles.aboutDivider} />
              <Text style={styles.aboutTeamTitle}>Made by Group 1</Text>

              {[
                ["2431001", "Silvyana Lim"],
                ["2431068", "Jessica Santana"],
                ["2431090", "Ruyi Yoputri"],
                ["2431159", "Heven Edrico"],
                ["2431214", "Wilson Lau"],
              ].map(([nim, name]) => (
                <View key={nim} style={styles.memberRow}>
                  <Text style={styles.memberNim}>{nim}</Text>
                  <Text style={styles.memberName}>{name}</Text>
                </View>
              ))}
              <Text style={styles.aboutVersion}>Version 1.0.0</Text>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );

  const renderAlarmModal = () => (
    <Modal
      visible={alarmModalVisible}
      transparent
      animationType="fade"
      onRequestClose={() => setAlarmModalVisible(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {editingTime === null ? "Add Schedule" : "Edit Schedule"}
            </Text>
            <TouchableOpacity onPress={() => setAlarmModalVisible(false)}>
              <Ionicons name="close" size={24} color={COLORS.text} />
            </TouchableOpacity>
          </View>

          <Text style={styles.inputLabel}>Set reminder time</Text>

          <View style={styles.pickerRow}>
            <View style={styles.pickerColumn}>
              <TouchableOpacity
                style={styles.pickerButton}
                onPress={() => stepHour(1)}
              >
                <Ionicons name="chevron-up" size={22} color={COLORS.darkBlue} />
              </TouchableOpacity>
              <Text style={styles.pickerValue}>{pad(alarmHour)}</Text>
              <TouchableOpacity
                style={styles.pickerButton}
                onPress={() => stepHour(-1)}
              >
                <Ionicons name="chevron-down" size={22} color={COLORS.darkBlue} />
              </TouchableOpacity>
              <Text style={styles.pickerLabel}>Hour</Text>
            </View>

            <Text style={styles.pickerColon}>:</Text>

            <View style={styles.pickerColumn}>
              <TouchableOpacity
                style={styles.pickerButton}
                onPress={() => stepMinute(1)}
              >
                <Ionicons name="chevron-up" size={22} color={COLORS.darkBlue} />
              </TouchableOpacity>
              <Text style={styles.pickerValue}>{pad(alarmMinute)}</Text>
              <TouchableOpacity
                style={styles.pickerButton}
                onPress={() => stepMinute(-1)}
              >
                <Ionicons name="chevron-down" size={22} color={COLORS.darkBlue} />
              </TouchableOpacity>
              <Text style={styles.pickerLabel}>Minute</Text>
            </View>
          </View>

          <View style={styles.quickRow}>
            {quickMinutes.map((m) => (
              <TouchableOpacity
                key={m}
                style={[
                  styles.quickChip,
                  alarmMinute === m && styles.quickChipActive,
                ]}
                onPress={() => {
                  setAlarmError("");
                  setAlarmMinute(m);
                }}
              >
                <Text
                  style={[
                    styles.quickChipText,
                    alarmMinute === m && { color: COLORS.white },
                  ]}
                >
                  :{pad(m)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {alarmError !== "" && (
            <Text style={styles.alarmErrorText}>{alarmError}</Text>
          )}

          <TouchableOpacity
            style={styles.modalPrimaryButton}
            onPress={saveAlarm}
            activeOpacity={0.8}
          >
            <Text style={styles.modalPrimaryText}>
              {editingTime === null ? "Add Schedule" : "Save Changes"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  const renderConfirmDrink = () => (
    <Modal
      visible={confirmVisible}
      transparent
      animationType="fade"
      onRequestClose={() => setConfirmVisible(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.confirmIcon}>
            <Ionicons name="water" size={30} color={COLORS.blue} />
          </View>
          <Text style={styles.confirmTitle}>Log this drink?</Text>
          <Text style={styles.confirmSubtitle}>
            1 glass · {glassSize} ml
          </Text>

          <View style={styles.confirmTimeBox}>
            <Ionicons name="time-outline" size={16} color={COLORS.blue} />
            <Text style={styles.confirmTimeText}>{drinkTime}</Text>
          </View>

          <Text style={styles.confirmNote}>
            Once logged, this drink can't be removed.
          </Text>

          <TouchableOpacity
            style={styles.modalPrimaryButton}
            onPress={confirmDrink}
            activeOpacity={0.8}
          >
            <Text style={styles.modalPrimaryText}>Confirm</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.confirmCancelButton}
            onPress={() => setConfirmVisible(false)}
          >
            <Text style={styles.confirmCancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.mainContent}>
        {db.loading && <Text style={styles.emptyText}>Loading...</Text>}
        {db.error !== "" && (
          <TouchableOpacity onPress={db.reload}>
            <Text style={styles.alarmErrorText}>{db.error} (tap to retry)</Text>
          </TouchableOpacity>
        )}
        {activeTab === "Home" && renderHome()}
        {activeTab === "Statistics" && renderStatistics()}
        {activeTab === "Reminder" && renderReminder()}
        {activeTab === "Profile" && renderProfile()}
      </View>

      <View style={styles.bottomNav}>
        {tabItems.map((tab) => {
          const isActive = activeTab === tab.name;

          return (
            <TouchableOpacity
              key={tab.name}
              style={styles.navItem}
              onPress={() => setActiveTab(tab.name)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={isActive ? tab.activeIcon : tab.icon}
                size={23}
                color={isActive ? COLORS.blue : COLORS.muted}
              />
              <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>
                {tab.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {renderModal()}
      {renderConfirmDrink()}
      {renderAlarmModal()}
    </SafeAreaView>
  );
}

// REUSABLE COMPONENTS

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.statCard}>
      <Ionicons name={icon} size={22} color={COLORS.blue} />
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function MenuItem({
  icon,
  title,
  subtitle,
  onPress,
  last = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[styles.menuItem, !last && styles.menuBorder]}
      onPress={onPress}
    >
      <View style={styles.menuIcon}>
        <Ionicons name={icon} size={21} color={COLORS.blue} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuTitle}>{title}</Text>
        <Text style={styles.menuSubtitle}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={19} color={COLORS.muted} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.cream,
  },
  mainContent: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 30,
  },

  // HEADER
  homeHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  greeting: {
    fontSize: 25,
    fontWeight: "800",
    color: COLORS.darkBlue,
  },
  homeSubtitle: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 5,
  },
  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 20,
  },
  dateText: {
    fontSize: 12,
    color: COLORS.muted,
  },
  pageHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 23,
  },
  pageTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: COLORS.darkBlue,
  },
  pageSubtitle: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 5,
  },
  headerIcon: {
    height: 45,
    width: 45,
    borderRadius: 15,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },

  // HOME PROGRESS
  progressCard: {
    backgroundColor: COLORS.lightBlue,
    borderRadius: 23,
    padding: 21,
    marginBottom: 25,
  },
  cardEyebrow: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.muted,
    letterSpacing: 1.2,
  },
  progressNumbers: {
    flexDirection: "row",
    alignItems: "baseline",
    marginTop: 8,
    marginBottom: 13,
  },
  bigNumber: {
    fontSize: 43,
    fontWeight: "800",
    color: COLORS.darkBlue,
  },
  goalNumber: {
    fontSize: 16,
    color: COLORS.muted,
    fontWeight: "600",
  },
  progressTrack: {
    height: 11,
    borderRadius: 20,
    backgroundColor: COLORS.white,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: COLORS.blue,
    borderRadius: 20,
  },
  progressFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
  },
  progressFooterText: {
    fontSize: 11,
    color: COLORS.darkBlue,
    fontWeight: "600",
  },

  // WATER GLASS
  glassSection: {
    alignItems: "center",
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.darkBlue,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 5,
  },
  glassOuter: {
    width: 150,
    alignItems: "center",
    marginTop: 22,
    marginBottom: 13,
  },
  glassTop: {
    width: 137,
    height: 20,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: COLORS.blue,
    backgroundColor: COLORS.white,
    zIndex: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  glassTopInner: {
    width: 117,
    height: 7,
    borderRadius: 50,
    backgroundColor: "#D7E8FC",
  },
  glassBody: {
    width: 125,
    height: 172,
    borderLeftWidth: 3,
    borderRightWidth: 3,
    borderBottomWidth: 3,
    borderColor: COLORS.blue,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: "hidden",
    marginTop: -2,
    backgroundColor: "#F1F7FF",
    position: "relative",
  },
  waterFill: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#A6CFFA",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  glassShine: {
    position: "absolute",
    top: 18,
    left: 13,
    width: 8,
    height: 95,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.6)",
  },
  glassMeasurement: {
    position: "absolute",
    top: 12,
    right: 9,
    backgroundColor: "rgba(255,255,255,0.8)",
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 8,
  },
  glassMeasurementText: {
    fontSize: 10,
    color: COLORS.darkBlue,
    fontWeight: "700",
  },
  glassBase: {
    width: 135,
    height: 7,
    backgroundColor: "#C8DDF7",
    borderRadius: 50,
    marginTop: 3,
  },
  glassCaption: {
    fontSize: 13,
    color: COLORS.muted,
    fontWeight: "500",
  },

  // BUTTONS
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 19,
  },
  addButton: {
    flex: 1,
    backgroundColor: COLORS.blue,
    height: 54,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 9,
  },
  addButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  confirmIcon: {
    width: 65,
    height: 65,
    borderRadius: 20,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  confirmTitle: {
    textAlign: "center",
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.darkBlue,
    marginTop: 14,
  },
  confirmSubtitle: {
    textAlign: "center",
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 5,
  },
  confirmTimeBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.paleBlue,
    borderRadius: 13,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: 18,
  },
  confirmTimeText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.darkBlue,
    flexShrink: 1,
    textAlign: "center",
  },
  confirmNote: {
    textAlign: "center",
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 12,
  },
  confirmCancelButton: {
    padding: 14,
    alignItems: "center",
    marginTop: 4,
  },
  confirmCancelText: {
    fontSize: 13,
    color: COLORS.muted,
    fontWeight: "600",
  },

  // SUMMARY
  summaryCard: {
    backgroundColor: COLORS.white,
    borderRadius: 19,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 13,
    gap: 12,
  },
  summaryIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.darkBlue,
  },
  summaryDescription: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 4,
  },
  summaryValue: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.blue,
  },
  tipCard: {
    backgroundColor: "#FFF8E9",
    padding: 14,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 5,
  },
  tipText: {
    fontSize: 12,
    color: COLORS.text,
    flex: 1,
    lineHeight: 18,
  },

  // COMMON CARD
  card: {
    backgroundColor: COLORS.white,
    padding: 19,
    borderRadius: 22,
    marginBottom: 17,
  },

  // CALENDAR
  monthNavigation: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 20,
    marginBottom: 18,
  },
  monthTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.darkBlue,
  },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  calendarCell: {
    width: "14.2857%",
    height: 43,
    alignItems: "center",
    justifyContent: "center",
  },
  weekDay: {
    fontSize: 10,
    color: COLORS.muted,
    fontWeight: "600",
  },
  calendarDay: {
    width: 33,
    height: 33,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  selectedDay: {
    borderWidth: 2,
    borderColor: COLORS.darkBlue,
  },
  calendarDayText: {
    fontSize: 12,
    color: COLORS.text,
    fontWeight: "600",
  },
  legendRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 17,
    paddingTop: 15,
    borderTopWidth: 1,
    borderColor: "#F0F2F5",
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  legendDot: {
    height: 8,
    width: 8,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 9,
    color: COLORS.muted,
  },
  selectedDateInfo: {
    marginTop: 16,
    backgroundColor: COLORS.paleBlue,
    padding: 12,
    borderRadius: 13,
  },
  selectedDateTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.darkBlue,
  },
  selectedDateAmount: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 4,
  },

  // CHART
  chartHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  chartContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "flex-end",
    height: 190,
    paddingTop: 20,
  },
  barColumn: {
    alignItems: "center",
    flex: 1,
    height: "100%",
    justifyContent: "flex-end",
  },
  barValue: {
    fontSize: 10,
    color: COLORS.darkBlue,
    marginBottom: 7,
    fontWeight: "600",
  },
  barTrack: {
    height: 130,
    justifyContent: "flex-end",
    width: 19,
    backgroundColor: COLORS.paleBlue,
    borderRadius: 10,
    overflow: "hidden",
  },
  bar: {
    width: "100%",
    borderRadius: 10,
  },
  barLabel: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 8,
  },
  sectionTitleOutside: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.darkBlue,
    marginTop: 7,
    marginBottom: 13,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
  },
  statCard: {
    width: "48%",
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 15,
    minHeight: 112,
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 9,
  },
  statValue: {
    fontSize: 15,
    color: COLORS.darkBlue,
    fontWeight: "800",
    marginTop: 4,
  },

  // REMINDER
  reminderHero: {
    alignItems: "center",
    paddingVertical: 25,
    marginBottom: 15,
    backgroundColor: COLORS.lightBlue,
    borderRadius: 23,
  },
  reminderHeroIcon: {
    height: 70,
    width: 70,
    borderRadius: 25,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  reminderHeroTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: COLORS.darkBlue,
  },
  reminderHeroSubtitle: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 7,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  settingIcon: {
    width: 42,
    height: 42,
    backgroundColor: COLORS.lightBlue,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  settingTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.darkBlue,
  },
  settingDescription: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 4,
  },
  switchTrack: {
    width: 48,
    height: 27,
    borderRadius: 20,
    backgroundColor: COLORS.gray,
    justifyContent: "center",
    padding: 3,
  },
  switchActive: {
    backgroundColor: COLORS.blue,
  },
  switchThumb: {
    width: 21,
    height: 21,
    backgroundColor: COLORS.white,
    borderRadius: 12,
  },
  switchThumbActive: {
    alignSelf: "flex-end",
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 19,
  },
  alarmRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    gap: 12,
  },
  alarmRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F0F2F5",
  },
  alarmInfo: {
    flex: 1,
  },
  alarmTime: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.darkBlue,
  },
  alarmTimeOff: {
    color: COLORS.muted,
  },
  alarmLabel: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 2,
  },
  alarmDelete: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "#FDEEEE",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontSize: 12,
    color: COLORS.muted,
    textAlign: "center",
    paddingVertical: 16,
  },
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    marginTop: 6,
  },
  pickerColumn: {
    alignItems: "center",
  },
  pickerButton: {
    width: 56,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },
  pickerValue: {
    fontSize: 44,
    fontWeight: "800",
    color: COLORS.darkBlue,
    marginVertical: 8,
  },
  pickerColon: {
    fontSize: 40,
    fontWeight: "800",
    color: COLORS.darkBlue,
    marginBottom: 22,
  },
  pickerLabel: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 6,
  },
  quickRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 9,
    marginTop: 16,
  },
  quickChip: {
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: COLORS.white,
  },
  quickChipActive: {
    backgroundColor: COLORS.blue,
  },
  quickChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.darkBlue,
  },
  alarmErrorText: {
    textAlign: "center",
    fontSize: 12,
    color: "#D96C6C",
    marginTop: 12,
  },
  addScheduleButton: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: COLORS.blue,
    borderRadius: 13,
    marginTop: 16,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  addScheduleText: {
    color: COLORS.blue,
    fontWeight: "700",
    fontSize: 12,
  },
  frequencyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F2F5",
  },
  frequencyText: {
    fontSize: 13,
    color: COLORS.text,
    fontWeight: "500",
  },

  // PROFILE
  profileCard: {
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    paddingVertical: 27,
    borderRadius: 23,
    marginBottom: 23,
  },
  avatar: {
    width: 85,
    height: 85,
    borderRadius: 45,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },
  profileName: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.darkBlue,
  },
  profileSubtitle: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 5,
  },
  editProfileButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.white,
    paddingHorizontal: 17,
    paddingVertical: 9,
    borderRadius: 12,
    marginTop: 16,
  },
  editProfileText: {
    fontSize: 11,
    color: COLORS.darkBlue,
    fontWeight: "700",
  },
  profileStats: {
    flexDirection: "row",
    backgroundColor: COLORS.white,
    padding: 18,
    borderRadius: 20,
    marginBottom: 23,
  },
  profileStatItem: {
    flex: 1,
    alignItems: "center",
    gap: 6,
  },
  profileStatDivider: {
    width: 1,
    backgroundColor: COLORS.gray,
  },
  profileStatValue: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.darkBlue,
  },
  profileStatLabel: {
    fontSize: 10,
    color: COLORS.muted,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    gap: 12,
  },
  menuBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F0F2F5",
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.paleBlue,
    alignItems: "center",
    justifyContent: "center",
  },
  menuTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.darkBlue,
  },
  menuSubtitle: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 4,
  },
  profileFooter: {
    fontSize: 12,
    color: COLORS.darkBlue,
    textAlign: "center",
    fontWeight: "700",
    marginTop: 12,
  },
  profileVersion: {
    fontSize: 10,
    color: COLORS.muted,
    textAlign: "center",
    marginTop: 6,
  },

  // MODAL
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(30,50,80,0.35)",
    justifyContent: "center",
    padding: 23,
  },
  modalContent: {
    backgroundColor: COLORS.cream,
    borderRadius: 23,
    padding: 22,
    maxHeight: "85%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 22,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: COLORS.darkBlue,
  },
  inputLabel: {
    fontSize: 12,
    color: COLORS.text,
    fontWeight: "600",
    marginBottom: 10,
  },
  textInput: {
    backgroundColor: COLORS.white,
    borderRadius: 13,
    padding: 14,
    color: COLORS.text,
    fontSize: 14,
    marginBottom: 17,
  },
  modalPrimaryButton: {
    backgroundColor: COLORS.blue,
    borderRadius: 14,
    padding: 15,
    alignItems: "center",
    marginTop: 15,
  },
  modalPrimaryText: {
    fontSize: 13,
    color: COLORS.white,
    fontWeight: "700",
  },
  choiceGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
  },
  choiceButton: {
    width: "47%",
    padding: 15,
    borderRadius: 13,
    backgroundColor: COLORS.white,
    alignItems: "center",
  },
  choiceActive: {
    backgroundColor: COLORS.blue,
  },
  choiceText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.darkBlue,
  },
  glassChoice: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray,
  },
  aboutLogo: {
    width: 65,
    height: 65,
    borderRadius: 20,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  aboutName: {
    textAlign: "center",
    fontSize: 23,
    fontWeight: "800",
    color: COLORS.darkBlue,
    marginTop: 10,
  },
  aboutDescription: {
    fontSize: 12,
    color: COLORS.muted,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 10,
  },
  aboutDivider: {
    height: 1,
    backgroundColor: COLORS.gray,
    marginVertical: 19,
  },
  aboutTeamTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.darkBlue,
    marginBottom: 12,
  },
  memberRow: {
    flexDirection: "row",
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray,
  },
  memberNim: {
    width: 85,
    fontSize: 11,
    color: COLORS.muted,
  },
  memberName: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.text,
  },
  aboutVersion: {
    textAlign: "center",
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 18,
  },

  // BOTTOM NAVIGATION
  bottomNav: {
    height: 72,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: "#EDF0F5",
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    paddingBottom: 5,
  },
  navItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  navLabel: {
    fontSize: 10,
    color: COLORS.muted,
    fontWeight: "500",
  },
  navLabelActive: {
    color: COLORS.blue,
    fontWeight: "800",
  },
});

export default App;
import React, { useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/hyrox';
import HomeScreen from '../screens/HomeScreen';
import TrainingPlanScreen from '../screens/TrainingPlanScreen';
import GroupScreen from '../screens/GroupScreen';
import ProfileScreen from '../screens/ProfileScreen';
import HistoryScreen from '../screens/HistoryScreen';
import WorkoutDetailScreen from '../screens/WorkoutDetailScreen';
import { Workout } from '../types';

const Tab = createBottomTabNavigator();

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

const TAB_ICONS: Record<string, { active: IoniconsName; inactive: IoniconsName }> = {
  Home:    { active: 'home',           inactive: 'home-outline' },
  Plan:    { active: 'calendar',       inactive: 'calendar-outline' },
  History: { active: 'time',           inactive: 'time-outline' },
  Group:   { active: 'people',         inactive: 'people-outline' },
  Profile: { active: 'person-circle',  inactive: 'person-circle-outline' },
};

export default function AppNavigator() {
  const [selectedWorkout, setSelectedWorkout] = useState<Workout | null>(null);
  const [workoutVisible, setWorkoutVisible] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  function openWorkout(workout: Workout) {
    setSelectedWorkout(workout);
    setWorkoutVisible(true);
  }

  function handleCompleted() {
    setWorkoutVisible(false);
    setRefreshKey(k => k + 1);
  }

  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarStyle: {
            backgroundColor: COLORS.darkCard,
            borderTopColor: 'rgba(255,255,255,0.06)',
            borderTopWidth: 1,
            height: 88,
            paddingBottom: 24,
            paddingTop: 12,
          },
          tabBarShowLabel: true,
          tabBarLabelStyle: {
            fontSize: 10,
            fontWeight: '600',
            letterSpacing: 0.3,
            marginTop: 2,
          },
          tabBarActiveTintColor: COLORS.primary,
          tabBarInactiveTintColor: COLORS.gray,
          tabBarIcon: ({ focused, color }) => {
            const icons = TAB_ICONS[route.name];
            return (
              <Ionicons
                name={focused ? icons.active : icons.inactive}
                size={24}
                color={color}
              />
            );
          },
        })}
      >
        <Tab.Screen name="Home">
          {() => <HomeScreen onWorkoutPress={openWorkout} refreshKey={refreshKey} />}
        </Tab.Screen>

        <Tab.Screen name="Plan">
          {() => <TrainingPlanScreen onWorkoutPress={openWorkout} />}
        </Tab.Screen>

        <Tab.Screen name="History" component={HistoryScreen} />

        <Tab.Screen name="Group" component={GroupScreen} />

        <Tab.Screen name="Profile" component={ProfileScreen} />
      </Tab.Navigator>

      <WorkoutDetailScreen
        workout={selectedWorkout}
        visible={workoutVisible}
        onClose={() => setWorkoutVisible(false)}
        onCompleted={handleCompleted}
      />
    </NavigationContainer>
  );
}

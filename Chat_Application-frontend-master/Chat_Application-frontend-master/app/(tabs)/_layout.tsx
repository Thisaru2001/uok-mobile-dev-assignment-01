// app/(tabs)/_layout.tsx
import { Tabs } from 'expo-router';
import FloatingTabBar from '../../components/FloatingTabBar';  

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar />}   
      screenOptions={{
        headerShown: false,   
      }}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="profile" />     
      <Tabs.Screen name="stories" />
      <Tabs.Screen name="calls" />
      
      
    </Tabs>
  );
}
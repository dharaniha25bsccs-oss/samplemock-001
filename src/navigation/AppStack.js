import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { colors } from '../theme/theme';
import DashboardScreen from '../screens/DashboardScreen';
import MyAssetsScreen from '../screens/MyAssetsScreen';
import AddAssetScreen from '../screens/AddAssetScreen';
import AssetDetailsScreen from '../screens/AssetDetailsScreen';
import ReportsScreen from '../screens/ReportsScreen';
import ReportScreen from '../screens/ReportScreen';
import PdfReportScreen from '../screens/PdfReportScreen';
import ProfileScreen from '../screens/ProfileScreen';

const Stack = createNativeStackNavigator();

export default function AppStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="Dashboard" component={DashboardScreen} />
      <Stack.Screen name="MyAssets" component={MyAssetsScreen} />
      <Stack.Screen name="AddAsset" component={AddAssetScreen} />
      <Stack.Screen name="AssetDetails" component={AssetDetailsScreen} />
      <Stack.Screen name="Reports" component={ReportsScreen} />
      <Stack.Screen name="Report" component={ReportScreen} />
      <Stack.Screen name="PdfReport" component={PdfReportScreen} />
      <Stack.Screen name="Profile" component={ProfileScreen} />
    </Stack.Navigator>
  );
}

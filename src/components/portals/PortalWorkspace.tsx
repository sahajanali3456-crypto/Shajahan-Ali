import React from 'react';
import { useStore } from '../../context/StoreContext';
import { PortalAuthGate } from './PortalAuthGate';
import { PosView } from './PosView';
import { AdminDashboardView } from './AdminDashboardView';
import { QuickStockView } from './QuickStockView';
import { PickerPortalView } from './PickerPortalView';
import { DeliveryPortalView } from './DeliveryPortalView';
import { RetailerPortalView } from './RetailerPortalView';

export const PortalWorkspace: React.FC = () => {
  const { activePortalRole } = useStore();

  return (
    <PortalAuthGate>
      {activePortalRole === 'pos' && <PosView />}
      {activePortalRole === 'admin' && <AdminDashboardView />}
      {activePortalRole === 'stock' && <QuickStockView />}
      {activePortalRole === 'picker' && <PickerPortalView />}
      {activePortalRole === 'delivery' && <DeliveryPortalView />}
      {activePortalRole === 'retailer' && <RetailerPortalView />}
    </PortalAuthGate>
  );
};

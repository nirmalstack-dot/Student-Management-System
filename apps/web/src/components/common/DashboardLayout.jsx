import { Outlet, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AppSidebar } from './AppSidebar';
import { AppHeader } from './AppHeader';
import { ThemeCustomizerDrawer } from '@/components/theme/ThemeCustomizer';

export function DashboardLayout() {
  const location = useLocation();

  return (
    <div className="min-h-screen edunexus-canvas flex">
      <AppSidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <AppHeader />
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="mx-auto max-w-[1440px]"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
      <ThemeCustomizerDrawer />
    </div>
  );
}

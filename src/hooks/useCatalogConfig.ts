import { useState, useEffect, useCallback } from 'react';
import {
  CatalogConfig,
  getCachedCatalogConfig,
  fetchCatalogConfig,
  saveCatalogConfig,
} from '@/lib/catalog-config';
import { supabase } from '@/integrations/supabase/client';

export function useCatalogConfig() {
  const [config, setConfig] = useState<CatalogConfig>(() => getCachedCatalogConfig());
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      const latest = await fetchCatalogConfig();
      setConfig(latest);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();

    const handleLocalUpdate = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail) setConfig(detail);
      else void refresh();
    };
    const handleGlobalSetting = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.key === 'catalog_config' || detail?.key === 'total_quads' || detail?.key === 'disabled_chale_ids') {
        void refresh();
      }
    };

    window.addEventListener('catalog_config_updated', handleLocalUpdate);
    window.addEventListener('global_setting_updated', handleGlobalSetting);

    const channelName = `catalog-config-sync-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'site_settings' }, (payload) => {
        const key = (payload?.new as any)?.key || (payload?.old as any)?.key;
        if (key === 'catalog_config' || key === 'total_quads' || key === 'disabled_chale_ids') {
          void refresh();
        }
      })
      .subscribe();

    return () => {
      window.removeEventListener('catalog_config_updated', handleLocalUpdate);
      window.removeEventListener('global_setting_updated', handleGlobalSetting);
      supabase.removeChannel(channel);
    };
  }, [refresh]);

  const save = useCallback(async (next: CatalogConfig) => {
    const saved = await saveCatalogConfig(next);
    setConfig(saved);
    return saved;
  }, []);

  return { config, isLoading, refresh, save };
}

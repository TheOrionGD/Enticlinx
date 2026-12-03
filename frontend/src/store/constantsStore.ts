import { create } from 'zustand';
import { dashboardApi, Constant, Department } from '../api/dashboardApi';

interface ConstantsState {
  roles: Record<string, string>;
  roleOptions: string[];
  entityColors: Record<string, string>;
  departments: Department[];
  isLoaded: boolean;
  isLoading: boolean;
  error: string | null;
  fetchConstants: () => Promise<void>;
}

export const useConstantsStore = create<ConstantsState>((set, get) => ({
  roles: {},
  roleOptions: [],
  entityColors: {},
  departments: [],
  isLoaded: false,
  isLoading: false,
  error: null,

  fetchConstants: async () => {
    if (get().isLoaded || get().isLoading) return;

    set({ isLoading: true, error: null });
    try {
      // Run both API calls concurrently
      const [constantsRes, depsRes] = await Promise.all([
        dashboardApi.getConstants(),
        dashboardApi.getDepartments()
      ]);

      let rolesData = {};
      let entityColorsData = {};
      
      const rolesConst = constantsRes.find(c => c.key === 'roles');
      if (rolesConst && rolesConst.data) {
        rolesData = rolesConst.data;
      }
      
      const colorsConst = constantsRes.find(c => c.key === 'entity_colors');
      if (colorsConst && colorsConst.data) {
        entityColorsData = colorsConst.data;
      }

      set({
        roles: rolesData as Record<string, string>,
        roleOptions: Object.values(rolesData) as string[],
        entityColors: entityColorsData as Record<string, string>,
        departments: depsRes,
        isLoaded: true,
        isLoading: false,
      });
    } catch (err: any) {
      set({ 
        error: err.message || 'Failed to fetch system constants',
        isLoading: false 
      });
    }
  }
}));

/**
 * React Query hooks for CLI installation and management
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { installerApi } from "@/lib/api";

/**
 * Hook to get system information including available package managers
 */
export function useSystemInfo() {
  return useQuery({
    queryKey: ["installer", "systemInfo"],
    queryFn: () => installerApi.getSystemInfo(),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

/**
 * Hook to check which CLI tools are installed
 */
export function useCliTools() {
  return useQuery({
    queryKey: ["installer", "cliTools"],
    queryFn: () => installerApi.checkCliTools(),
    staleTime: 60 * 1000, // 1 minute
  });
}

/**
 * Hook to get available package managers
 */
export function usePackageManagers() {
  return useQuery({
    queryKey: ["installer", "packageManagers"],
    queryFn: () => installerApi.getPackageManagers(),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

/**
 * Hook to install Factory CLI
 */
export function useInstallCli() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (packageManager: string) => installerApi.installCli(packageManager),
    onSuccess: () => {
      // Invalidate CLI tools query to refresh installation status
      queryClient.invalidateQueries({ queryKey: ["installer", "cliTools"] });
      queryClient.invalidateQueries({ queryKey: ["installer", "systemInfo"] });
    },
  });
}

/**
 * Hook to update Factory CLI
 */
export function useUpdateCli() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (packageManager: string) => installerApi.updateCli(packageManager),
    onSuccess: () => {
      // Invalidate CLI tools query to refresh version info
      queryClient.invalidateQueries({ queryKey: ["installer", "cliTools"] });
      queryClient.invalidateQueries({ queryKey: ["installer", "systemInfo"] });
    },
  });
}

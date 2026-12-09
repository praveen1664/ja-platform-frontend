/**
 * Helm Chart information extracted from ArgoCD Application
 */
export interface HelmChartInfo {
  name: string;
  repo: string;
  version?: string;
}

/**
 * Parse YAML (ArgoCD Application or Kustomization) and extract Helm chart information using regex
 * @param appFileContent - Raw YAML content (ArgoCD Application or Kustomization file)
 * @returns Array of Helm charts used by the application
 */
export function parseHelmCharts(appFileContent: string): HelmChartInfo[] {
  try {
    const charts: HelmChartInfo[] = [];

    // Pattern to match helmCharts section (works for both ArgoCD and Kustomize)
    // Kustomize: helmCharts: at root level
    // ArgoCD: spec.source.helm.helmCharts or spec.sources[].helm.helmCharts
    // Example:
    //   helmCharts:
    //     - name: generic-app
    //       repo: https://justadvancetechnology.github.io/helm-charts
    //       version: 1.1.17

    // Find all helmCharts entries (line by line parsing)
    const lines = appFileContent.split('\n');
    let inHelmCharts = false;
    let currentChart: Partial<HelmChartInfo> = {};

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      // Detect helmCharts section start
      if (trimmed.startsWith('helmCharts:')) {
        inHelmCharts = true;
        continue;
      }

      // Exit helmCharts section if we hit a non-indented key
      if (inHelmCharts && line.match(/^\S/) && !trimmed.startsWith('-')) {
        inHelmCharts = false;
        // Save current chart if complete
        if (currentChart.name && currentChart.repo) {
          charts.push(currentChart as HelmChartInfo);
          currentChart = {};
        }
      }

      if (inHelmCharts) {
        // New chart entry
        if (trimmed.startsWith('- name:')) {
          // Save previous chart if complete
          if (currentChart.name && currentChart.repo) {
            charts.push(currentChart as HelmChartInfo);
          }
          currentChart = {
            name: trimmed.replace('- name:', '').trim(),
          };
        }
        // Chart name (if not inline with -)
        else if (trimmed.startsWith('name:') && !currentChart.name) {
          currentChart.name = trimmed.replace('name:', '').trim();
        }
        // Repository
        else if (trimmed.startsWith('repo:')) {
          currentChart.repo = trimmed.replace('repo:', '').trim();
        }
        // Version
        else if (trimmed.startsWith('version:')) {
          currentChart.version = trimmed.replace('version:', '').trim();
        }
      }
    }

    // Save last chart if complete
    if (currentChart.name && currentChart.repo) {
      charts.push(currentChart as HelmChartInfo);
    }

    return charts;
  } catch (error) {
    console.error("[helm-chart] Failed to parse Helm charts:", error);
    return [];
  }
}

/**
 * Extract values file names from Kustomization YAML
 * @param kustomizationContent - Raw YAML content of kustomization.yaml
 * @returns Array of values file names used by Helm charts
 */
export function extractValuesFileNames(kustomizationContent: string): string[] {
  try {
    const valuesFiles: string[] = [];
    const lines = kustomizationContent.split('\n');
    let inHelmCharts = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      // Detect helmCharts section start
      if (trimmed.startsWith('helmCharts:')) {
        inHelmCharts = true;
        continue;
      }

      // Exit helmCharts section if we hit a non-indented key
      if (inHelmCharts && line.match(/^\S/) && !trimmed.startsWith('-')) {
        inHelmCharts = false;
      }

      if (inHelmCharts) {
        // Look for valuesFile in any chart entry
        if (trimmed.startsWith('valuesFile:')) {
          const valuesFile = trimmed.replace('valuesFile:', '').trim();
          if (valuesFile) {
            valuesFiles.push(valuesFile);
          }
        }
      }
    }

    return valuesFiles;
  } catch (error) {
    console.error("[helm-chart] Failed to extract values file names:", error);
    return [];
  }
}

/** Pine's own palette, light or dark with the system like the desktop app. */
export function followScheme(): void {
  const darkScheme = matchMedia("(prefers-color-scheme: dark)");
  const apply = () =>
    document.documentElement.classList.toggle("dark", darkScheme.matches);
  apply();
  darkScheme.addEventListener("change", apply);
}

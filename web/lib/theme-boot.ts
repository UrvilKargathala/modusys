// Plain (server-safe) part of the theme: the storage key and the script that puts the saved theme on before first paint.
export const THEME_KEY = "modusys-theme";
export const THEME_BOOT_SCRIPT = `try{if(localStorage.getItem("${THEME_KEY}")==="dark")document.documentElement.classList.add("dark")}catch(e){}`;

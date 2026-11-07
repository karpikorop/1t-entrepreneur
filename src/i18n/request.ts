import { getRequestConfig } from "next-intl/server";
import messages from "../../messages/uk.json";

export const defaultLocale = "uk";
export const timeZone = "Europe/Kyiv";

export default getRequestConfig(async () => ({
  locale: defaultLocale,
  timeZone,
  messages,
}));

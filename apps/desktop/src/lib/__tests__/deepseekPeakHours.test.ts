import { describe, expect, it } from "vitest";
import { isDeepSeekModel, isDeepSeekPeakTime } from "../deepseekPeakHours";

const at = (beijing: string) =>
  isDeepSeekPeakTime(new Date(`${beijing}:00+08:00`));

describe("isDeepSeekPeakTime", () => {
  it("covers mornings and afternoons in Beijing, ends excluded", () => {
    const peak = ["09:00", "11:59", "14:00", "17:59"];
    const offPeak = ["00:00", "08:59", "12:00", "13:59", "18:00", "23:00"];
    for (const time of peak) expect(at(`2026-12-18T${time}`), time).toBe(true);
    for (const time of offPeak)
      expect(at(`2026-12-18T${time}`), time).toBe(false);
  });

  it("leaves out weekends", () => {
    expect(at("2026-12-19T10:00")).toBe(false);
    expect(at("2026-12-20T10:00")).toBe(false);
    expect(at("2026-12-21T10:00")).toBe(true);
  });

  it("leaves out China's public holidays", () => {
    const holidays = [
      "2026-01-01", // New Year
      "2026-02-16", // Lunar New Year's Eve
      "2026-02-17",
      "2026-02-19",
      "2024-04-04", // Qingming
      "2026-05-01", // Labour Day
      "2026-06-19", // Dragon Boat
      "2026-09-25", // Mid-Autumn
      "2026-10-01", // National Day
      "2027-06-09",
      "2027-09-15",
    ];
    for (const day of holidays) expect(at(`${day}T10:00`), day).toBe(false);
    for (const day of ["2026-02-13", "2026-06-18", "2026-09-24"])
      expect(at(`${day}T10:00`), day).toBe(true);
  });
});

it("knows a DeepSeek model by its id or name", () => {
  expect(isDeepSeekModel("deepseek-v4.1-flash:fast")).toBe(true);
  expect(isDeepSeekModel("custom", "DeepSeek V4 Pro")).toBe(true);
  expect(isDeepSeekModel("gpt-6", undefined)).toBe(false);
});

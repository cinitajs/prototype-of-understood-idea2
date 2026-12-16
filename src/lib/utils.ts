import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(dateStr: string | Date): string {
  const date = typeof dateStr === "string" ? new Date(dateStr) : dateStr;
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(dateStr: string | Date): string {
  const date = typeof dateStr === "string" ? new Date(dateStr) : dateStr;
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export const DIFFICULTY_LABELS: Record<string, string> = {
  main_idea: "I didn't understand the main idea",
  teacher_example: "I didn't understand the teacher's example",
  partial_understanding: "I only understood part of the lesson",
  cannot_apply_rule: "I cannot apply the rule",
  need_more_examples: "I need more examples",
};

export const UNDERSTANDING_LABELS: Record<string, string> = {
  complete: "I understand completely",
  mostly: "I understand most of it",
  little: "I understand a little",
  none: "I don't understand",
};

export const CLARITY_LABELS: Record<string, string> = {
  very_clear: "Very clear",
  clear: "Clear",
  a_little_difficult: "A little difficult",
  difficult: "Difficult",
};

export const LEARNING_METHOD_LABELS: Record<string, string> = {
  additional_examples: "Additional examples",
  slower_explanations: "Slower explanations",
  images_and_videos: "Images and videos",
  group_activities: "Group activities",
  more_exercises: "More exercises",
};

export const SPEED_LABELS: Record<string, string> = {
  yes: "Yes, too quickly",
  no: "No, pace was good",
  sometimes: "Sometimes",
};

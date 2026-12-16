"use client";

import { useMemo, useState } from "react";
import { BarChart3, Lock, MessageSquareQuote } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { CLARITY_LABELS, formatDate } from "@/lib/utils";
import type { getTeacherAnalyticsData } from "@/lib/backend/teacher-services";

type AnalyticsData = Awaited<ReturnType<typeof getTeacherAnalyticsData>>;

export function TeacherTeachingClient({
  initialData,
}: {
  initialData: AnalyticsData;
}) {
  const [data, setData] = useState(initialData);
  const [classId, setClassId] = useState("");
  const [lessonId, setLessonId] = useState("");

  const availableLessons = useMemo(() => {
    if (!classId) return initialData.lessons;
    return initialData.lessons.filter((l) => l.class_id === classId);
  }, [classId, initialData.lessons]);

  async function applyFilters(nextClass: string, nextLesson: string) {
    setClassId(nextClass);
    setLessonId(nextLesson);
    const qs = new URLSearchParams();
    if (nextClass) qs.set("classId", nextClass);
    if (nextLesson) qs.set("lessonId", nextLesson);
    const res = await fetch(`/api/teacher/analytics?${qs.toString()}`);
    if (res.ok) {
      setData(await res.json());
    }
  }

  const fb = data.feedbackSummary;

  const clarityChart = [
    { name: "Very clear", count: fb.clarityCounts.very_clear },
    { name: "Clear", count: fb.clarityCounts.clear },
    { name: "A little difficult", count: fb.clarityCounts.a_little_difficult },
    { name: "Difficult", count: fb.clarityCounts.difficult },
  ];

  const methodsChart = [
    { name: "More examples", count: fb.methodCounts.additional_examples },
    { name: "Slower pace", count: fb.methodCounts.slower_explanations },
    { name: "Images/Videos", count: fb.methodCounts.images_and_videos },
    { name: "Group work", count: fb.methodCounts.group_activities },
    { name: "More exercises", count: fb.methodCounts.more_exercises },
  ];

  const speedChart = [
    { name: "No (good pace)", count: fb.speedCounts.no },
    { name: "Sometimes", count: fb.speedCounts.sometimes },
    { name: "Yes (too fast)", count: fb.speedCounts.yes },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Review Your Teaching
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Aggregated feedback from My Learning Voice. Individual student
            identities remain completely private.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Select
            aria-label="Filter by class"
            value={classId}
            onChange={(e) => applyFilters(e.target.value, "")}
            className="w-48"
          >
            <option value="">All classes</option>
            {initialData.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by lesson"
            value={lessonId}
            onChange={(e) => applyFilters(classId, e.target.value)}
            className="w-48"
          >
            <option value="">All lessons</option>
            {availableLessons.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="rounded-xl border border-[#CCFBF1] bg-[#F0FDFA] p-3.5 text-xs text-[#003731] flex items-center gap-2">
        <Lock className="h-4 w-4 text-[#0F766E] shrink-0" />
        <span>
          Privacy guarantee: student names and identifiers are never exposed on
          this page so learners can give honest teaching feedback.
        </span>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Feedback Responses"
          value={fb.totalResponses}
          icon={BarChart3}
          tone="indigo"
        />
        <StatCard
          label="Requests for More Examples"
          value={fb.methodCounts.additional_examples}
          icon={BarChart3}
          tone="teal"
        />
        <StatCard
          label="Requests for More Exercises"
          value={fb.methodCounts.more_exercises}
          icon={BarChart3}
          tone="blue"
        />
        <StatCard
          label="Group Activity Requests"
          value={fb.methodCounts.group_activities}
          icon={BarChart3}
          tone="amber"
        />
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Lesson Clarity Ratings</CardTitle>
            <CardDescription>Was the lesson clear?</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={clarityChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#4338CA" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Preferred Learning Methods</CardTitle>
            <CardDescription>What helps students understand better?</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={methodsChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#14B8A6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Teaching Speed Feedback</CardTitle>
            <CardDescription>Did the teacher explain too quickly?</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={speedChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#3B82F6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquareQuote className="h-5 w-5 text-[#4338CA]" />
              Anonymous Student Comments ({fb.anonymousComments.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {fb.anonymousComments.length === 0 ? (
              <p className="text-sm text-[#64748B]">
                No written comments yet for this filter.
              </p>
            ) : (
              fb.anonymousComments.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="neutral">{c.lesson_title}</Badge>
                      <Badge variant="secondary">
                        {CLARITY_LABELS[c.clarity_rating]}
                      </Badge>
                    </div>
                    <span className="text-[11px] text-[#64748B]">
                      {formatDate(c.created_at)}
                    </span>
                  </div>
                  <p className="text-sm text-[#0F172A]">&ldquo;{c.comments}&rdquo;</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

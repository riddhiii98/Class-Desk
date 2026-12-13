"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface TaskDistributionDatum {
  name: string;
  count: number;
  fill: string;
}

export interface EventProgressDatum {
  name: string;
  completion: number;
  totalTasks: number;
}

export function DashboardCharts({
  taskDistribution,
  eventProgress,
}: {
  taskDistribution: TaskDistributionDatum[];
  eventProgress: EventProgressDatum[];
}) {
  const totalTasks = taskDistribution.reduce((acc, item) => acc + item.count, 0);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Task Status Distribution</CardTitle>
          <CardDescription>
            Live breakdown across Pending, In Progress, Blocked, and Completed
          </CardDescription>
        </CardHeader>
        <CardContent>
          {totalTasks === 0 ? (
            <div className="flex h-60 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
              Create tasks to visualize status distribution.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={taskDistribution}
                  margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {taskDistribution.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Event Completion Progress</CardTitle>
          <CardDescription>
            Percentage of assigned tasks completed per club event
          </CardDescription>
        </CardHeader>
        <CardContent>
          {eventProgress.length === 0 ? (
            <div className="flex h-60 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
              Schedule events to track completion progress charts.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={eventProgress}
                  margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar
                    dataKey="completion"
                    fill="#1D4ED8"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

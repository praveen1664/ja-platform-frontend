"use client";

import { CheckCircle2, XCircle, AlertTriangle } from "lucide-react";

interface AlertProps {
  type: "success" | "error" | "warning";
  title: string;
  message?: string;
  action?: React.ReactNode;
  className?: string;
}

const alertConfig = {
  success: {
    icon: CheckCircle2,
    borderColor: "border-green-200",
    bgColor: "bg-green-50",
    iconColor: "text-green-400",
    titleColor: "text-green-800",
    messageColor: "text-green-700",
  },
  error: {
    icon: XCircle,
    borderColor: "border-red-200",
    bgColor: "bg-red-50",
    iconColor: "text-red-400",
    titleColor: "text-red-800",
    messageColor: "text-red-700",
  },
  warning: {
    icon: AlertTriangle,
    borderColor: "border-yellow-200",
    bgColor: "bg-yellow-50",
    iconColor: "text-yellow-600",
    titleColor: "text-yellow-800",
    messageColor: "text-yellow-700",
  },
};

export function Alert({
  type,
  title,
  message,
  action,
  className = "",
}: AlertProps) {
  const config = alertConfig[type];
  const Icon = config.icon;

  return (
    <div
      className={`rounded-lg border ${config.borderColor} ${config.bgColor} p-4 ${className}`}
    >
      <div className="flex">
        <div className="flex-shrink-0">
          <Icon className={`h-5 w-5 ${config.iconColor}`} />
        </div>
        <div className="ml-3">
          <h3 className={`text-sm font-medium ${config.titleColor}`}>{title}</h3>
          {message && (
            <div className={`mt-2 text-sm ${config.messageColor}`}>{message}</div>
          )}
          {action && <div className="mt-2">{action}</div>}
        </div>
      </div>
    </div>
  );
}

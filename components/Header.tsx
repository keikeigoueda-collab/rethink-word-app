import { Sparkles, Flame, Bell } from "lucide-react";

export default function Header() {
  // TODO: 後で本物の連続日数ロジックに置き換える
  const streakDays = 12;

  return (
    <header className="w-full max-w-md flex items-center justify-between">
      <div className="flex items-center gap-1.5">
        <h1 className="text-2xl font-extrabold text-blue-600 tracking-tight">
          Rethink
        </h1>
        <Sparkles className="w-5 h-5 text-blue-400" strokeWidth={2.5} />
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1 bg-orange-50 text-orange-600 px-2.5 py-1 rounded-full text-sm font-bold">
          <Flame className="w-4 h-4" strokeWidth={2.5} />
          {streakDays}日連続！
        </div>
        <button className="relative text-gray-400 hover:text-gray-600">
          <Bell className="w-5 h-5" />
          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-red-500 rounded-full" />
        </button>
      </div>
    </header>
  );
}
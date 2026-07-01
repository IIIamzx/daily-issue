"use client";

import { useAuth } from "@/lib/auth-context";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronsUpDown } from "lucide-react";

export function UserSwitcher() {
  const { currentUser, setCurrentUser, users } = useAuth();

  if (!currentUser) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground">
        加载中...
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-accent transition-colors outline-none">
        <Avatar className="h-7 w-7">
          <AvatarFallback className="text-xs bg-primary/10 text-primary">
            {currentUser.avatar || currentUser.name.slice(0, 1)}
          </AvatarFallback>
        </Avatar>
        <span className="flex-1 truncate text-left font-medium">{currentUser.name}</span>
        <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>切换用户</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {users.map((user) => (
          <DropdownMenuItem
            key={user.id}
            onClick={() => setCurrentUser(user)}
            className={user.id === currentUser.id ? "bg-accent" : ""}
          >
            <Avatar className="mr-2 h-6 w-6">
              <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                {user.avatar || user.name.slice(0, 1)}
              </AvatarFallback>
            </Avatar>
            <span className="flex-1">{user.name}</span>
            {user.id === currentUser.id && (
              <span className="text-xs text-primary">当前</span>
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

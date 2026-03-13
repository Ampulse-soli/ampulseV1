"use client";

import { useState, useRef, useEffect } from 'react';
import { Bell, Search, Settings, User, LogOut, ChevronDown, Shield } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import { Notification } from '@/lib/supabase';
import { useAuthContext } from '../../contexts/AuthContext';

interface HeaderProps {
  notifications: Notification[];
  onNotificationClick: (notification: Notification) => void;
}

export default function Header({ notifications, onNotificationClick }: HeaderProps) {
  const { profile, signOut } = useAuthContext();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (err) {
      console.error('Erreur déconnexion:', err);
    }
  };

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">S</span>
            </div>
            <h1 className="text-xl font-bold text-gray-900">SoliReserve</h1>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder="Rechercher..."
              className="pl-10 w-64"
            />
          </div>

          <div className="relative">
            <Button variant="ghost" size="sm" className="relative">
              <Bell className="h-5 w-5" />
              {notifications.length > 0 && (
                <Badge className="absolute -top-1 -right-1 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs">
                  {notifications.length}
                </Badge>
              )}
            </Button>
          </div>

          {/* User menu */}
          <div className="relative" ref={menuRef}>
            <Button
              variant="ghost"
              size="sm"
              className="flex items-center gap-2"
              onClick={() => setShowUserMenu(!showUserMenu)}
            >
              <div className="w-7 h-7 bg-blue-100 rounded-full flex items-center justify-center">
                <User className="h-4 w-4 text-blue-600" />
              </div>
              {profile && (
                <span className="text-sm font-medium text-gray-700 hidden md:inline">
                  {profile.prenom} {profile.nom}
                </span>
              )}
              <ChevronDown className="h-3 w-3 text-gray-400" />
            </Button>

            {showUserMenu && (
              <div className="absolute right-0 top-full mt-1 w-64 bg-white border border-gray-200 rounded-lg shadow-lg z-50">
                {profile && (
                  <div className="px-4 py-3 border-b border-gray-100">
                    <p className="font-medium text-sm">{profile.prenom} {profile.nom}</p>
                    <p className="text-xs text-gray-500">{profile.email}</p>
                    {profile.is_owner && (
                      <div className="flex items-center gap-1 mt-1">
                        <Shield className="h-3 w-3 text-blue-600" />
                        <span className="text-xs text-blue-600 font-medium">Propriétaire du compte</span>
                      </div>
                    )}
                  </div>
                )}
                <div className="py-1">
                  <button
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <LogOut className="h-4 w-4" />
                    Se déconnecter
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

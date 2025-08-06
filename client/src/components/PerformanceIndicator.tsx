import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Clock, Database, Image, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

interface CacheStats {
  cache: {
    hits: { [key: string]: number };
    misses: { [key: string]: number };
    totalHits: number;
    totalMisses: number;
    hitRate: string;
    total: number;
  };
  thumbnails: {
    pending: number;
    processing: number;
    completed: number;
    failed: number;
    total: number;
  } | null;
  timestamp: string;
}

export function PerformanceIndicator() {
  const [isOpen, setIsOpen] = useState(false);
  
  const { data: stats, isLoading } = useQuery<CacheStats>({
    queryKey: ['/api/cache/stats'],
    refetchInterval: 30000, // Update every 30 seconds
    enabled: isOpen, // Only fetch when popover is open
  });

  if (isLoading && isOpen) {
    return (
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="sm" className="text-muted-foreground">
            <TrendingUp className="h-4 w-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80">
          <div className="text-center text-muted-foreground">
            Loading performance data...
          </div>
        </PopoverContent>
      </Popover>
    );
  }

  const hitRate = stats?.cache ? parseFloat(stats.cache.hitRate.replace('%', '')) : 0;
  const hitRateColor = hitRate >= 80 ? 'text-green-600' : hitRate >= 60 ? 'text-yellow-600' : 'text-red-600';

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground">
          <TrendingUp className="h-4 w-4" />
          {stats?.cache && (
            <span className="ml-1 text-xs">
              {stats.cache.hitRate}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96">
        <div className="space-y-4">
          <div className="flex items-center space-x-2">
            <TrendingUp className="h-5 w-5 text-blue-600" />
            <h3 className="text-lg font-semibold">Performance Metrics</h3>
          </div>

          {stats?.cache && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center space-x-2">
                  <Database className="h-4 w-4" />
                  <span>Cache Performance</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Hit Rate</span>
                  <div className="flex items-center space-x-2">
                    <Progress value={hitRate} className="w-20" />
                    <Badge variant="outline" className={hitRateColor}>
                      {stats.cache.hitRate}
                    </Badge>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-muted-foreground">Cache Hits</div>
                    <div className="font-medium text-green-600">{stats.cache.totalHits}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Cache Misses</div>
                    <div className="font-medium text-red-600">{stats.cache.totalMisses}</div>
                  </div>
                </div>

                <div className="text-xs text-muted-foreground">
                  Total requests: {stats.cache.total}
                </div>
              </CardContent>
            </Card>
          )}

          {stats?.thumbnails && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center space-x-2">
                  <Image className="h-4 w-4" />
                  <span>Thumbnail Processing</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Pending</span>
                    <Badge variant="secondary">{stats.thumbnails.pending}</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Processing</span>
                    <Badge variant="default">{stats.thumbnails.processing}</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Completed</span>
                    <Badge variant="outline" className="text-green-600">
                      {stats.thumbnails.completed}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Failed</span>
                    <Badge variant="outline" className="text-red-600">
                      {stats.thumbnails.failed}
                    </Badge>
                  </div>
                </div>

                {stats.thumbnails.total > 0 && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span>Progress</span>
                      <span>
                        {Math.round(((stats.thumbnails.completed + stats.thumbnails.failed) / stats.thumbnails.total) * 100)}%
                      </span>
                    </div>
                    <Progress 
                      value={((stats.thumbnails.completed + stats.thumbnails.failed) / stats.thumbnails.total) * 100}
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {stats && (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <div className="flex items-center space-x-1">
                <Clock className="h-3 w-3" />
                <span>Updated: {new Date(stats.timestamp).toLocaleTimeString()}</span>
              </div>
              <Badge variant="outline" className="text-xs">Live</Badge>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
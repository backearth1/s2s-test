import { keepPreviousData, useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { AlertCircle, ArrowLeft, RefreshCw, ScrollText } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import {
  Table,
  type TableColumnsType,
} from '@lark-apaas/client-toolkit/antd-table';

import { s2sApi } from '@client/src/api/s2s';
import { TranscriptList } from '@client/src/components/s2s/transcript-list';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@client/src/components/ui/sheet';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { cn } from '@client/src/lib/utils';
import { formatDuration } from '@client/src/features/s2s/format';
import {
  S2S_SESSION_STATUS_LABELS,
  type S2SSessionStatus,
  type S2SSessionSummary,
} from '@shared/api.interface';

const PAGE_SIZE = 20;

const STATUS_CLASS: Record<S2SSessionStatus, string> = {
  creating: 'border-status-warn/40 text-status-warn',
  live: 'border-status-ok/40 text-status-ok',
  ended: 'border-border text-muted-foreground',
  failed: 'border-status-live/40 text-status-live',
};

const SessionsPage = () => {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<'all' | S2SSessionStatus>('all');
  const [detailId, setDetailId] = useState('');

  const listQuery = useQuery({
    queryKey: ['s2s', 'sessions', page, status],
    queryFn: () =>
      s2sApi.listSessions({
        page,
        pageSize: PAGE_SIZE,
        status: status === 'all' ? undefined : status,
      }),
    retry: false,
    placeholderData: keepPreviousData,
  });

  const detailQuery = useQuery({
    queryKey: ['s2s', 'session', detailId],
    queryFn: () => s2sApi.getSession(detailId),
    enabled: Boolean(detailId),
    retry: false,
  });

  const columns: TableColumnsType<S2SSessionSummary> = [
    {
      title: '开始时间',
      dataIndex: 'startedAt',
      width: 160,
      fixed: 'left',
      render: (value: string) => (
        <span className="tnum">{dayjs(value).format('MM-DD HH:mm:ss')}</span>
      ),
    },
    {
      title: '引擎',
      dataIndex: 'engine',
      width: 130,
      render: (value: string) =>
        value === 'qwen'
          ? 'Qwen-Omni'
          : value === 'llm-tts'
            ? 'LLM + TTS'
            : value,
    },
    {
      title: '形象',
      dataIndex: 'avatarLabel',
      width: 180,
      render: (value: string) => <span className="truncate">{value || '—'}</span>,
    },
    {
      title: '音色',
      dataIndex: 'voice',
      width: 100,
      render: (value: string) => value || '—',
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (value: S2SSessionStatus) => (
        <Badge variant="outline" className={cn('border-current/30', STATUS_CLASS[value])}>
          {S2S_SESSION_STATUS_LABELS[value]}
        </Badge>
      ),
    },
    {
      title: '时长',
      dataIndex: 'durationSec',
      width: 90,
      align: 'right',
      render: (value: number) => <span className="tnum">{formatDuration(value)}</span>,
    },
    {
      title: '消息',
      dataIndex: 'messageCount',
      width: 80,
      align: 'right',
      render: (value: number) => <span className="tnum">{value}</span>,
    },
    {
      title: '动作',
      dataIndex: 'actionCount',
      width: 80,
      align: 'right',
      render: (value: number) => <span className="tnum">{value}</span>,
    },
    {
      title: '操作',
      key: 'action',
      width: 90,
      fixed: 'right',
      render: (_value, record) => (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`查看会话 ${dayjs(record.startedAt).format('MM-DD HH:mm:ss')}`}
          onClick={() => setDetailId(record.id)}
        >
          查看
        </Button>
      ),
    },
  ];

  const items = listQuery.data?.items ?? [];
  const total = listQuery.data?.total ?? 0;

  const detailMessages = (detailQuery.data?.transcript ?? []).map((item, index) => ({
    id: `${detailId}-${index}`,
    role: item.role,
    text: item.text,
    at: item.at,
  }));

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[1200px] flex-col gap-5 px-4 py-6 lg:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-semibold">会话记录</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            每次体验的引擎、形象、时长与完整对话都会保留在这里。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div>
            <label htmlFor="status-filter" className="sr-only">
              按状态筛选
            </label>
            <Select
              value={status}
              onValueChange={(value) => {
                setStatus(value as 'all' | S2SSessionStatus);
                setPage(1);
              }}
            >
              <SelectTrigger id="status-filter" className="w-[140px]">
                <SelectValue placeholder="全部状态" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部状态</SelectItem>
                <SelectItem value="live">进行中</SelectItem>
                <SelectItem value="ended">已结束</SelectItem>
                <SelectItem value="failed">失败</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button
            variant="outline"
            size="icon"
            aria-label="刷新会话记录"
            onClick={() => void listQuery.refetch()}
            disabled={listQuery.isFetching}
          >
            <RefreshCw
              className={cn('h-4 w-4', listQuery.isFetching && 'animate-spin')}
              aria-hidden="true"
            />
          </Button>
        </div>
      </header>

      {listQuery.isError ? (
        <section className="panel flex flex-col items-center gap-3 rounded-lg px-6 py-12 text-center">
          <AlertCircle className="h-7 w-7 text-status-live" aria-hidden="true" />
          <div className="text-[14px] font-medium">读取会话记录失败</div>
          <p className="text-[12px] text-muted-foreground">
            {getApiErrorMessage(listQuery.error, '请稍后重试')}
          </p>
          <Button variant="outline" onClick={() => void listQuery.refetch()}>
            重新读取
          </Button>
        </section>
      ) : listQuery.isLoading ? (
        <section className="panel space-y-3 rounded-lg p-4">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </section>
      ) : total === 0 ? (
        <section className="panel flex min-h-[420px] flex-col items-center justify-center gap-4 rounded-lg px-6 py-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-muted/50">
            <ScrollText className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
          </div>
          <div>
            <div className="text-[15px] font-medium">
              {status === 'all' ? '还没有会话记录' : '该状态下没有记录'}
            </div>
            <p className="mt-1 text-[12px] text-muted-foreground">
              完成一次实时语音体验后，这里会自动生成记录。
            </p>
          </div>
          <Button asChild>
            <Link to="/">去体验台</Link>
          </Button>
        </section>
      ) : (
        <section className="panel overflow-hidden rounded-lg">
          <Table<S2SSessionSummary>
            columns={columns}
            dataSource={items}
            rowKey="id"
            size="middle"
            scroll={{ x: 1000, y: 520 }}
            pagination={{
              current: page,
              pageSize: PAGE_SIZE,
              total,
              showSizeChanger: false,
              onChange: (nextPage) => setPage(nextPage),
            }}
          />
        </section>
      )}

      <Sheet open={Boolean(detailId)} onOpenChange={(open) => !open && setDetailId('')}>
        <SheetContent side="right" className="flex w-full flex-col sm:max-w-[560px]">
          <SheetHeader>
            <SheetTitle>会话详情</SheetTitle>
            <SheetDescription>
              {detailQuery.data
                ? `${detailQuery.data.avatarLabel || '—'} · ${dayjs(
                    detailQuery.data.startedAt,
                  ).format('YYYY-MM-DD HH:mm:ss')}`
                : '读取中…'}
            </SheetDescription>
          </SheetHeader>

          {detailQuery.isLoading ? (
            <div className="space-y-3 px-4">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : detailQuery.isError || !detailQuery.data ? (
            <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
              <AlertCircle className="h-6 w-6 text-status-live" aria-hidden="true" />
              <p className="text-[12px] text-muted-foreground">
                {getApiErrorMessage(detailQuery.error, '会话详情读取失败')}
              </p>
              <Button variant="outline" onClick={() => void detailQuery.refetch()}>
                重试
              </Button>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="grid grid-cols-3 gap-2 px-4 py-3">
                {[
                  { label: '状态', value: S2S_SESSION_STATUS_LABELS[detailQuery.data.status] },
                  { label: '时长', value: formatDuration(detailQuery.data.durationSec) },
                  { label: '动作', value: String(detailQuery.data.actionCount) },
                  { label: '消息', value: String(detailQuery.data.messageCount) },
                  { label: '喂流', value: `${Math.round(detailQuery.data.fedSeconds)}s` },
                  { label: '音色', value: detailQuery.data.voice || '—' },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-md border border-border/70 bg-muted/30 px-2.5 py-2"
                  >
                    <div className="text-[10px] text-muted-foreground">{item.label}</div>
                    <div className="tnum mt-1 truncate text-[13px]">{item.value}</div>
                  </div>
                ))}
              </div>
              {detailQuery.data.error ? (
                <div className="mx-4 mb-2 rounded-md border border-status-live/40 bg-status-live/10 px-3 py-2 text-[11px] text-status-live">
                  {detailQuery.data.error}
                </div>
              ) : null}
              <TranscriptList
                messages={detailMessages}
                emptyHint="这场会话没有留下对话内容。"
                className="min-h-0"
              />
              <div className="border-t border-border p-4">
                <Button variant="outline" className="w-full" onClick={() => setDetailId('')}>
                  <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  返回列表
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default SessionsPage;

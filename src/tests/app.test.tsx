import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../app/App';
import { useJobStore } from '../stores/jobStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useStatsStore } from '../stores/statsStore';

describe('App M1 shell', () => {
  afterEach(() => {
    cleanup();
    useJobStore.getState().reset();
    useSettingsStore.getState().resetDefaults();
    useStatsStore.getState().resetStats();
  });

  it('renders the shredder skeleton, loads/starts/cancels sample preview, and toggles mute & settings', async () => {
    render(<App />);

    expect(screen.getByText('Shredly')).toBeInTheDocument();
    expect(screen.getAllByText('纯模拟模式').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: '清空箱体' })).toBeDisabled();

    // Load synthetic sample preview
    fireEvent.click(screen.getByRole('button', { name: '示例图片' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '移出纸张' })).toBeInTheDocument();
    });

    // Shred button is now enabled in M1
    const shredBtn = screen.getByRole('button', { name: '开始碎纸' });
    expect(shredBtn).toBeEnabled();

    fireEvent.click(shredBtn);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '取消碎纸' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: '取消碎纸' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '选择图片' })).toBeInTheDocument();
    });

    // Toggle mute
    const muteBtn = screen.getByRole('button', { name: /静音/ });
    fireEvent.click(muteBtn);
    expect(screen.getByRole('button', { name: /取消静音/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Open settings modal, verify Trash mode is still locked in M1, and switch language
    fireEvent.click(screen.getByRole('button', { name: '设置' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /清理模式/ })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    expect(screen.getByText('Shredder Settings')).toBeInTheDocument();
  });

  it('rejects unsupported dropped files and displays a readable validation alert', async () => {
    render(<App />);

    const dropSection = screen.getByLabelText('拖入截图，或点击下方按钮');
    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });

    fireEvent.drop(dropSection, {
      dataTransfer: {
        files: [badFile],
      },
    });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/仅支持 PNG、JPEG 或 WebP/);
    });
  });
});

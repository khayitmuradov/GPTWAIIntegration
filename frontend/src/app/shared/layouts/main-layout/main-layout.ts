import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Icon, IconName } from '../../ui/icon/icon';
import { ThemeService } from '../../../core/services/theme.service';
import { WorkspaceStore } from '../../../core/services/workspace-store';
import { BrandGuidelinesCard } from '../../../features/brand-guidelines/brand-guidelines-card';

interface NavItem {
  label: string;
  icon: IconName;
  path: string;
}

interface NavGroup {
  label: string;
  icon: IconName;
  items: NavItem[];
}

@Component({
  selector: 'app-main-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, BrandGuidelinesCard],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout {
  private readonly themeService = inject(ThemeService);
  private readonly workspace = inject(WorkspaceStore);

  protected readonly theme = this.themeService.theme;
  protected readonly themeIcon = computed<IconName>(() => (this.theme() === 'dark' ? 'sun' : 'moon'));

  /** Mobile drawer state. */
  protected readonly drawerOpen = signal(false);

  /** "Activate" navigation group, expanded by default. */
  protected readonly navGroup: NavGroup = {
    label: 'Activate',
    icon: 'bolt',
    items: [
      { label: 'Create Post', icon: 'sparkles', path: '/create-post' },
      { label: 'Activate+', icon: 'bolt', path: '/activate-plus' },
      { label: 'Compare', icon: 'compare', path: '/compare' },
      { label: 'Dashboard', icon: 'layout', path: '/social-posts' },
      { label: 'History', icon: 'history', path: '/history' },
    ],
  };

  protected readonly groupOpen = signal(true);

  protected toggleGroup(): void {
    this.groupOpen.update((v) => !v);
  }

  protected toggleTheme(): void {
    this.themeService.toggle();
  }

  protected toggleDrawer(): void {
    this.drawerOpen.update((v) => !v);
  }

  protected closeDrawer(): void {
    this.drawerOpen.set(false);
  }

  /**
   * Sidebar nav click. Clicking "Create Post" always starts a clean composer,
   * so a generation reopened via "Open in Create Post" doesn't linger. Other
   * items just close the mobile drawer.
   */
  protected onNavClick(item: NavItem): void {
    this.closeDrawer();
    if (item.path === '/create-post') {
      this.workspace.reset();
    }
  }
}

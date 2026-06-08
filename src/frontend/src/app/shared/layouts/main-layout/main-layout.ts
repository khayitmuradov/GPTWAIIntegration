import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Icon, IconName } from '../../ui/icon/icon';
import { ThemeService } from '../../../core/services/theme.service';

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
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout {
  private readonly themeService = inject(ThemeService);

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
      { label: 'Social Posts', icon: 'layout', path: '/social-posts' },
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
}

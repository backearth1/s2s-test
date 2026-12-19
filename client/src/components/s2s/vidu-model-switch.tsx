import {
  ToggleGroup,
  ToggleGroupItem,
} from '@client/src/components/ui/toggle-group';
import {
  S2S_VIDU_MODELS,
  S2S_VIDU_MODEL_LABELS,
  type S2SViduModel,
} from '@shared/api.interface';

interface ViduModelSwitchProps {
  value: S2SViduModel | null;
  onChange: (model: S2SViduModel) => void;
  disabled?: boolean;
}

export function ViduModelSwitch({
  value,
  onChange,
  disabled = false,
}: ViduModelSwitchProps) {
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <span className="text-[11px] text-muted-foreground">模型</span>
      <ToggleGroup
        type="single"
        value={value ?? ''}
        onValueChange={(next) => {
          if (next === 'vidu-s2' || next === 'vidu-s3') {
            onChange(next);
          }
        }}
        variant="outline"
        size="sm"
        disabled={disabled}
        aria-label="数字人模型"
        className="bg-muted/40"
      >
        {S2S_VIDU_MODELS.map((model) => (
          <ToggleGroupItem
            key={model}
            value={model}
            disabled={disabled}
            aria-label={`切换到 ${S2S_VIDU_MODEL_LABELS[model]} 模型`}
            title={`Vidu ${S2S_VIDU_MODEL_LABELS[model]}`}
            className="tnum h-8 px-3 text-[11px] data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
          >
            {S2S_VIDU_MODEL_LABELS[model]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

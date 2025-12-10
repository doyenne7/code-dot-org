import {GenericAlertDialogProps} from './GenericAlertDialog';
import {GenericConfirmationDialogProps} from './GenericConfirmationDialog';
import {GenericDialogProps} from './GenericDialog';
import {GenericDropdownProps} from './GenericDropdown';
import {GenericPromptProps} from './GenericPrompt';
import {ImportFromBackpackDialogProps} from './ImportFromBackpackDialog';
import {PendingDialogProps} from './PendingDialog';
import {SkipDialogProps} from './SkipDialog';
import {StartOverDialogProps} from './StartOverDialog';

export enum DialogType {
  GenericAlert = 'GenericAlert',
  GenericConfirmation = 'GenericConfirmation',
  GenericPrompt = 'GenericPrompt',
  GenericDropdown = 'GenericDropdown',
  GenericDialog = 'GenericDialog',
  Skip = 'Skip',
  StartOver = 'StartOver',
  PendingDialog = 'PendingDialog',
  ImportFromBackpack = 'ImportFromBackpack',
}

export type DialogCloseActionType = 'cancel' | 'neutral' | 'confirm';
export type DialogCloseFunctionType = (
  type: DialogCloseActionType,
  args?: unknown
) => void;

export type DialogClosePromiseReturnType = {
  type: DialogCloseActionType;
  args?: unknown;
};

export type SpecificTypedDialogProps =
  | (GenericAlertDialogProps & {
      type: DialogType.GenericAlert;
    })
  | (GenericConfirmationDialogProps & {
      type: DialogType.GenericConfirmation;
    })
  | (GenericDropdownProps & {
      type: DialogType.GenericDropdown;
    })
  | (GenericPromptProps & {
      type: DialogType.GenericPrompt;
    })
  | (GenericDialogProps & {
      type: DialogType.GenericDialog;
    })
  | (SkipDialogProps & {type: DialogType.Skip})
  | (StartOverDialogProps & {type: DialogType.StartOver})
  | (PendingDialogProps & {
      type: DialogType.PendingDialog;
    })
  | (ImportFromBackpackDialogProps & {type: DialogType.ImportFromBackpack});

export type TypedDialogProps = SpecificTypedDialogProps & {
  throwOnCancel?: boolean;
};

export type AnyDialogType =
  | GenericAlertDialogProps
  | GenericConfirmationDialogProps
  | GenericDialogProps
  | GenericDropdownProps
  | GenericPromptProps
  | SkipDialogProps
  | StartOverDialogProps
  | PendingDialogProps
  | ImportFromBackpackDialogProps;

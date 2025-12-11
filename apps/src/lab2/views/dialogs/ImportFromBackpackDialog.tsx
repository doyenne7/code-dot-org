import Button from '@code-dot-org/component-library/button';
import {useTheme} from '@code-dot-org/component-library/common/contexts';
import {SimpleDropdown} from '@code-dot-org/component-library/dropdown';
import FontAwesomeV6Icon from '@code-dot-org/component-library/fontAwesomeV6Icon';
import {
  BodyTwoText,
  Heading3,
} from '@code-dot-org/component-library/typography';
import FocusTrap from 'focus-trap-react';
import React, {useCallback, useEffect, useMemo} from 'react';

import {MultiFileSource, ProjectFile} from '@cdo/apps/lab2/types';
import {EVENTS} from '@cdo/apps/metrics/AnalyticsConstants';
import BackpackClientApi from '@cdo/apps/sharedComponents/backpack/BackpackClientApi';
import {useAppDispatch, useAppSelector} from '@cdo/apps/util/reduxHooks';

import {
  createNewFileThunk,
  saveFileThunk,
} from '../../redux/lab2ProjectReduxThunks';
import {sendLab2AnalyticsEvent} from '../../utils';

import {
  fetchFileContentAndImport,
  validateBackpackFileName,
} from './backpackDialogHelpers';
import {useDialogControl} from './DialogControlContext';

import genericModuleStyles from './generic-dialog.module.scss';
import moduleStyles from './import-from-backpack-dialog.module.scss';

export interface ImportFromBackpackDialogProps {
  backpackApi: BackpackClientApi;
  validationFile?: ProjectFile;
  // TODO: figure out workaround for this type error?
  handleCancel?: () => void;
}

const ImportFromBackpackDialog: React.FC<ImportFromBackpackDialogProps> = ({
  backpackApi,
  validationFile,
}) => {
  const projectFiles = useAppSelector(
    state => (state.lab2Project.projectSources?.source as MultiFileSource).files
  );
  const {closeDialog} = useDialogControl();
  const channelId =
    useAppSelector(state => state.lab.channel && state.lab.channel.id) || '';
  const [backpackFiles, setBackpackFile] = React.useState<
    {value: string; text: string}[] | null
  >(null);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedFile, setSelectedFile] = React.useState<string | undefined>(
    undefined
  );
  const [isImportingDuplicate, setIsImportingDuplicate] =
    React.useState<boolean>(false);
  const [isImportingDuplicateSupport, setIsImportingDuplicateSupport] =
    React.useState<boolean>(false);
  const [newFileName, setNewFileName] = React.useState<string>('');
  const {theme} = useTheme();
  const [showDeleteConfirmation, setShowDeleteConfirmation] =
    React.useState<boolean>(false);
  const [isConfirmPending, setIsConfirmPending] =
    React.useState<boolean>(false);
  const [isSecondaryConfirmPending, setIsSecondaryConfirmPending] =
    React.useState<boolean>(false);
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (backpackApi) {
      backpackApi.getFileList(
        // onError
        () => setError('There was an error in getting the Backpack file list.'),
        // onSuccess
        (files: string[]) => {
          const filesForDropdown = files.map(filename => ({
            value: filename,
            text: filename,
          }));
          setBackpackFile(filesForDropdown);
          setSelectedFile(files.length > 0 ? files[0] : undefined);
        }
      );
    }
  }, [backpackApi]);

  const fileListPending = backpackFiles === null && error === null;
  const noItems = backpackFiles !== null && backpackFiles.length === 0;
  const showDropdown =
    !fileListPending &&
    !error &&
    !noItems &&
    !isImportingDuplicate &&
    !isImportingDuplicateSupport &&
    !showDeleteConfirmation;
  const showConfirmButton = !fileListPending && !error && !noItems;

  const handleDelete = useCallback(() => {
    if (selectedFile) {
      setIsConfirmPending(true);
      backpackApi.deleteFiles(
        [selectedFile],
        () => {
          setIsConfirmPending(false);
          setError(`There was an error in deleting ${selectedFile}.`);
        },
        () => {
          setIsConfirmPending(false);
          sendLab2AnalyticsEvent(EVENTS.CODEBRIDGE_DELETE_FROM_BACKPACK, {
            fileType: selectedFile.split('.').pop()?.toLowerCase() || '',
          });
          closeDialog('neutral');
        }
      );
    }
  }, [backpackApi, closeDialog, selectedFile]);

  const importToBackpack = useCallback(
    (selectedFileName: string, successMetric: string, newFileName?: string) => {
      const onError = (errorMessage: string) => {
        setIsConfirmPending(false);
        setIsSecondaryConfirmPending(false);
        setError(errorMessage);
      };
      const onSuccess = () => {
        setIsConfirmPending(false);
        setIsSecondaryConfirmPending(false);
        closeDialog('confirm');
      };
      fetchFileContentAndImport(
        backpackApi,
        (args: {fileName: string; contents: string; url?: string}) =>
          dispatch(createNewFileThunk(args)),
        (args: {fileId: string; contents: string; url?: string}) =>
          dispatch(saveFileThunk(args)),
        projectFiles,
        channelId,
        selectedFileName,
        successMetric,
        onSuccess,
        onError,
        newFileName
      );
    },
    [backpackApi, channelId, closeDialog, dispatch, projectFiles]
  );

  const handleImportWithValidation = useCallback(() => {
    if (!selectedFile) {
      return;
    }
    setIsConfirmPending(true);
    const {isSupportFileName, newFileName} = validateBackpackFileName(
      selectedFile,
      projectFiles,
      validationFile
    );
    if (isSupportFileName) {
      setNewFileName(newFileName);
      setIsImportingDuplicateSupport(true);
      setIsConfirmPending(false);
      return;
    } else if (newFileName !== selectedFile) {
      setNewFileName(newFileName);
      setIsImportingDuplicate(true);
      setIsConfirmPending(false);
      return;
    }
    importToBackpack(
      selectedFile,
      EVENTS.CODEBRIDGE_IMPORT_FROM_BACKPACK_NEW,
      selectedFile
    );
  }, [selectedFile, projectFiles, validationFile, importToBackpack]);

  const handleImportReplacingFile = useCallback(() => {
    if (!selectedFile) {
      return;
    }
    setIsConfirmPending(true);
    importToBackpack(
      selectedFile,
      EVENTS.CODEBRIDGE_IMPORT_FROM_BACKPACK_REPLACE
    );
  }, [selectedFile, importToBackpack]);

  const handleImportWithNewName = useCallback(
    (isSecondaryConfirm: boolean) => {
      if (!selectedFile) {
        return;
      }
      if (isSecondaryConfirm) {
        setIsSecondaryConfirmPending(true);
      } else {
        setIsConfirmPending(true);
      }
      importToBackpack(
        selectedFile,
        EVENTS.CODEBRIDGE_IMPORT_FROM_BACKPACK_NEW,
        newFileName
      );
    },
    [selectedFile, newFileName, importToBackpack]
  );

  const {confirmText, confirmCallback, isConfirmDestructive} = useMemo(() => {
    if (showDeleteConfirmation) {
      return {
        confirmText: 'Delete',
        confirmCallback: handleDelete,
        isConfirmDestructive: true,
      };
    }
    if (isImportingDuplicateSupport) {
      return {
        confirmText: `Import as ${newFileName}`,
        confirmCallback: () => handleImportWithNewName(false),
      };
    } else if (isImportingDuplicate) {
      return {
        confirmText: `Replace existing file`,
        confirmCallback: handleImportReplacingFile,
      };
    } else {
      return {
        confirmText: 'Import to project',
        confirmCallback: handleImportWithValidation,
      };
    }
  }, [
    showDeleteConfirmation,
    isImportingDuplicateSupport,
    isImportingDuplicate,
    handleDelete,
    newFileName,
    handleImportWithNewName,
    handleImportReplacingFile,
    handleImportWithValidation,
  ]);

  const bodyMessage = useMemo(() => {
    if (error) {
      return undefined;
    } else if (showDeleteConfirmation) {
      return `You are about to delete ${selectedFile} from your Backpack.`;
    } else if (isImportingDuplicate) {
      return ` Would you like to replace the current file with this file or import
            this file as ${newFileName}?`;
    } else if (isImportingDuplicateSupport) {
      return `This file already exists in the level's support code. Would you like
            to import it as ${newFileName}?`;
    } else if (noItems) {
      return 'Files saved to your Backpack will appear here.';
    }
  }, [
    error,
    isImportingDuplicate,
    isImportingDuplicateSupport,
    newFileName,
    noItems,
    selectedFile,
    showDeleteConfirmation,
  ]);

  return (
    <FocusTrap>
      <div
        className={genericModuleStyles['genericDialog-' + theme]}
        role="dialog"
        aria-modal="true"
      >
        <div>
          <Heading3>
            {showDeleteConfirmation
              ? 'Delete from Backpack'
              : 'Import from Backpack'}
          </Heading3>
        </div>
        {fileListPending && (
          <div className={genericModuleStyles.spinnerContainer}>
            <FontAwesomeV6Icon
              iconName="spinner"
              animationType="spin"
              className={genericModuleStyles.spinnerIcon}
            />
          </div>
        )}
        {error && (
          <BodyTwoText className={moduleStyles.errorMessage}>
            <FontAwesomeV6Icon
              iconName="circle-exclamation"
              iconStyle="regular"
              className={moduleStyles.alertIcon}
            />{' '}
            {error} Close this window and try again.
          </BodyTwoText>
        )}
        {bodyMessage && <BodyTwoText>{bodyMessage}</BodyTwoText>}
        {showDropdown && backpackFiles && (
          <SimpleDropdown
            name="import-backpack-file-dropdown"
            items={backpackFiles}
            selectedValue={selectedFile}
            onChange={e => setSelectedFile(e.target.value)}
            labelText={''}
          />
        )}
        <div className={genericModuleStyles.buttonContainer}>
          <div className={genericModuleStyles.outerButtonContainer}>
            {!error && (
              <Button
                onClick={() => closeDialog('cancel')}
                className={genericModuleStyles.cancel}
                type="secondary"
                color={theme === 'Dark' ? 'white' : 'gray'}
                text={'Cancel'}
              />
            )}

            <div className={genericModuleStyles.innerButtonContainer}>
              {!error && isImportingDuplicate && (
                <Button
                  onClick={() => handleImportWithNewName(true)}
                  type="secondary"
                  color={'white'}
                  text={`Import as ${newFileName}`}
                  isPending={isSecondaryConfirmPending}
                />
              )}
              {showDropdown && (
                <Button
                  onClick={() => setShowDeleteConfirmation(true)}
                  type="secondary"
                  color={'destructive'}
                  text={`Delete file from Backpack`}
                />
              )}
              {showConfirmButton && (
                <Button
                  onClick={confirmCallback}
                  type="primary"
                  color={'purple'}
                  text={confirmText}
                  id="uitest-generic-dialog-ok"
                  isPending={isConfirmPending}
                />
              )}
            </div>
            {error && (
              <Button
                onClick={() => closeDialog('confirm')}
                type="primary"
                color={isConfirmDestructive ? 'destructive' : 'purple'}
                text={'OK'}
              />
            )}
          </div>
        </div>
      </div>
    </FocusTrap>
  );
};

export default ImportFromBackpackDialog;

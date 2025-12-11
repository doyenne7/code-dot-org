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

import {DEFAULT_FOLDER_ID} from '@cdo/apps/codebridge/constants';
import {
  DuplicateFileError,
  getFileNameWithNumberSuffix,
  isDuplicateFileName,
} from '@cdo/apps/codebridge/utils';
import {MultiFileSource, ProjectFile} from '@cdo/apps/lab2/types';
import {EVENTS} from '@cdo/apps/metrics/AnalyticsConstants';
import BackpackClientApi from '@cdo/apps/sharedComponents/backpack/BackpackClientApi';
import HttpClient from '@cdo/apps/util/HttpClient';
import {useAppDispatch, useAppSelector} from '@cdo/apps/util/reduxHooks';
import {createUuid} from '@cdo/apps/utils';

import {
  createNewFileThunk,
  saveFileThunk,
} from '../../redux/lab2ProjectReduxThunks';
import {sendLab2AnalyticsEvent} from '../../utils';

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

  const pending = backpackFiles === null && error === null;
  const noItems = backpackFiles !== null && backpackFiles.length === 0;
  const showDropdown =
    !pending &&
    !error &&
    !noItems &&
    !isImportingDuplicate &&
    !isImportingDuplicateSupport &&
    !showDeleteConfirmation;
  const showConfirmButton = !pending && !error && !noItems;

  // TODO: confirm delete before deleting.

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

  const fetchFileContentAndImport = useCallback(
    async (
      selectedFileName: string,
      successMetric: string,
      newFileName?: string
    ) => {
      const resetConfirmPending = () => {
        setIsConfirmPending(false);
        setIsSecondaryConfirmPending(false);
      };
      const response = await backpackApi.fetchFileResponse(selectedFileName);
      if (!response || response instanceof Error) {
        resetConfirmPending();
        setError(`There was an error in getting ${selectedFileName}.`);
        return;
      }
      let fileContent = '';
      let url: string | undefined = undefined;
      if (response?.headers.get('Content-Type')?.startsWith('image/')) {
        // Handle image file content as a blob, and upload as an asset.
        // Store the url as the new file contents.
        const blob = await response.blob();
        const uuid = createUuid();
        const fileType = selectedFileName.split('.').pop();
        const uploadUrl = `/v3/assets/${channelId}/${uuid}.${fileType}`;
        try {
          await HttpClient.put(uploadUrl, blob);
        } catch (error) {
          resetConfirmPending();
          setError(`There was an error in getting ${selectedFileName}.`);
          return;
        }
        url = uploadUrl;
      } else {
        fileContent = await response.text();
      }
      if (newFileName) {
        dispatch(
          createNewFileThunk({
            fileName: newFileName,
            contents: fileContent,
            url,
          })
        );
      } else {
        const fileId = Object.keys(projectFiles).find(
          id =>
            projectFiles[id].name === selectedFileName &&
            projectFiles[id].folderId === DEFAULT_FOLDER_ID
        );
        if (fileId) {
          dispatch(saveFileThunk({fileId, contents: fileContent, url}));
        }
      }
      sendLab2AnalyticsEvent(successMetric, {
        fileType: newFileName?.split('.').pop()?.toLowerCase() || '',
      });
      resetConfirmPending();
      closeDialog('confirm');
    },
    [backpackApi, channelId, closeDialog, dispatch, projectFiles]
  );

  const handleImportWithValidation = useCallback(() => {
    if (!selectedFile) {
      return;
    }
    setIsConfirmPending(true);
    let isDuplicateName = isDuplicateFileName({
      fileName: selectedFile,
      folderId: DEFAULT_FOLDER_ID,
      projectFiles,
      isStartMode: false,
      validationFile,
    });
    const isSupportFileName =
      isDuplicateName === DuplicateFileError.DUPLICATE_SUPPORT_FILE;
    let newFileName = selectedFile;
    while (isDuplicateName) {
      newFileName = getFileNameWithNumberSuffix(newFileName);
      isDuplicateName = isDuplicateFileName({
        fileName: newFileName,
        folderId: DEFAULT_FOLDER_ID,
        projectFiles,
        isStartMode: false,
        validationFile,
      });
    }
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
    fetchFileContentAndImport(
      selectedFile,
      EVENTS.CODEBRIDGE_IMPORT_FROM_BACKPACK_NEW,
      selectedFile
    );
  }, [selectedFile, projectFiles, validationFile, fetchFileContentAndImport]);

  const handleImportReplacingFile = useCallback(() => {
    if (!selectedFile) {
      return;
    }
    setIsConfirmPending(true);
    fetchFileContentAndImport(
      selectedFile,
      EVENTS.CODEBRIDGE_IMPORT_FROM_BACKPACK_REPLACE
    );
  }, [selectedFile, fetchFileContentAndImport]);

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
      fetchFileContentAndImport(
        selectedFile,
        EVENTS.CODEBRIDGE_IMPORT_FROM_BACKPACK_NEW,
        newFileName
      );
    },
    [selectedFile, newFileName, fetchFileContentAndImport]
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
        {pending && (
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

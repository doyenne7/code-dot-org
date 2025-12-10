import Button from '@code-dot-org/component-library/button';
import {useTheme} from '@code-dot-org/component-library/common/contexts';
import {SimpleDropdown} from '@code-dot-org/component-library/dropdown';
import FontAwesomeV6Icon from '@code-dot-org/component-library/fontAwesomeV6Icon';
import {
  BodyTwoText,
  Heading3,
} from '@code-dot-org/component-library/typography';
import FocusTrap from 'focus-trap-react';
import React, {useMemo} from 'react';

import {MultiFileSource} from '@cdo/apps/lab2/types';
import {EVENTS} from '@cdo/apps/metrics/AnalyticsConstants';
import BackpackClientApi from '@cdo/apps/sharedComponents/backpack/BackpackClientApi';
import {useAppSelector} from '@cdo/apps/util/reduxHooks';

import {sendLab2AnalyticsEvent} from '../../utils';

import {useDialogControl} from './DialogControlContext';

import genericModuleStyles from './generic-dialog.module.scss';

enum ErrorType {
  FILE_LIST_FETCH = 'FILE_LIST_FETCH',
}

export interface ImportFromBackpackDialogProps {
  backpackApi: BackpackClientApi;
  // TODO: figure out workaround for this type error?
  handleCancel?: () => void;
}

const ImportFromBackpackDialog: React.FC<ImportFromBackpackDialogProps> = ({
  backpackApi,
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
  const [isDeletePending, setIsDeletePending] = React.useState<boolean>(false);
  React.useEffect(() => {
    if (backpackApi) {
      backpackApi.getFileList(
        // onError
        () => setError(ErrorType.FILE_LIST_FETCH),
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
  const errorMessage = useMemo(() => {
    if (error === ErrorType.FILE_LIST_FETCH) {
      return 'There was an error in getting the Backpack file list.';
    }
  }, [error]);
  const noItems = backpackFiles !== null && backpackFiles.length === 0;
  const showDropdown =
    !pending &&
    !error &&
    !noItems &&
    !isImportingDuplicate &&
    !isImportingDuplicateSupport;
  const neutralText = isImportingDuplicate
    ? `Import as ${newFileName}`
    : showDropdown
    ? 'Delete file from Backpack'
    : undefined;
  const showConfirmButton = !pending && !error && !noItems;
  const confirmText = isImportingDuplicateSupport
    ? `Import as ${newFileName}`
    : isImportingDuplicate
    ? 'Replace existing file'
    : 'Import to project';

  const handleDelete = () => {
    if (selectedFile) {
      setIsDeletePending(true);
      backpackApi.deleteFiles(
        [selectedFile],
        () => {
          setIsDeletePending(false);
          setError(`There was an error in deleting ${selectedFile}.`);
        },
        () => {
          setIsDeletePending(false);
          sendLab2AnalyticsEvent(EVENTS.CODEBRIDGE_DELETE_FROM_BACKPACK, {
            fileType: selectedFile.split('.').pop()?.toLowerCase() || '',
          });
          closeDialog('neutral');
        }
      );
    }
  };

  return (
    <FocusTrap>
      <div
        className={genericModuleStyles['genericDialog-' + theme]}
        role="dialog"
        aria-modal="true"
      >
        <div>
          <Heading3>Import from Backpack</Heading3>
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
        {errorMessage /* todo: styling */ && (
          <BodyTwoText>{errorMessage}</BodyTwoText>
        )}
        {noItems && (
          <BodyTwoText>
            Files saved to your Backpack will appear here.
          </BodyTwoText>
        )}
        {isImportingDuplicate && (
          <BodyTwoText>
            Would you like to replace the current file with this file or import
            this file as {newFileName}?
          </BodyTwoText>
        )}

        {isImportingDuplicateSupport && (
          <BodyTwoText>
            This file already exists in the level's support code. Would you like
            to import it as {newFileName}?
          </BodyTwoText>
        )}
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
            <Button
              onClick={() => closeDialog('cancel')}
              className={genericModuleStyles.cancel}
              type="secondary"
              color={theme === 'Dark' ? 'white' : 'gray'}
              text={'Cancel'}
            />

            <div className={genericModuleStyles.innerButtonContainer}>
              {isImportingDuplicate && (
                <Button
                  onClick={() => {}}
                  type="secondary"
                  color={'white'}
                  text={`Import as ${newFileName}`}
                />
              )}
              {showDropdown && (
                <Button
                  onClick={handleDelete}
                  type="secondary"
                  color={'destructive'}
                  text={`Delete file from Backpack`}
                  isPending={isDeletePending}
                />
              )}
              {showConfirmButton && (
                <Button
                  onClick={() => {}}
                  type="primary"
                  color={'purple'}
                  text={confirmText}
                  id="uitest-generic-dialog-ok"
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </FocusTrap>
  );
};

export default ImportFromBackpackDialog;
